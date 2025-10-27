import {
  WorkflowSettings,
  WorkflowTrigger,
  createKindeAPI,
  onPostAuthenticationEvent,
} from '@kinde/infrastructure'

/**
 * Post Authentication Workflow
 * Triggered after user authentication.
 * Fetches UTM data and can be used to sync user/tenant data to external systems.
 */
export const workflowSettings: WorkflowSettings = {
  id: 'postAuthenticationUTMSync',
  name: 'Post Authentication UTM Sync',
  trigger: WorkflowTrigger.PostAuthentication,
  bindings: {
    'kinde.env': {},
    'kinde.fetch': {},
    'kinde.mfa': {},
    url: {},
  },
}

// Type definitions
interface UserProperty {
  key: string
  value: string
}

interface UserPropertiesResponse {
  data?: {
    properties?: UserProperty[]
  }
}

interface UTMData {
  utm_source?: string | null
  utm_campaign?: string | null
  utm_content?: string | null
  utm_medium?: string | null
  utm_term?: string | null
}

export default async function Workflow(event: onPostAuthenticationEvent) {
  const userId = event.context.user.id

  console.log('[Post Auth Workflow] Starting workflow for user', {
    userId,
    timestamp: new Date().toISOString(),
  })

  const kindeAPI = await createKindeAPI(event)

  try {
    console.log('[Post Auth Workflow] Fetching user properties from Kinde API')

    // Fetch user properties (contains UTM data)
    const response = (await kindeAPI.get({
      endpoint: `users/${userId}/properties`,
    })) as UserPropertiesResponse

    // Parse the array of properties
    const properties = response?.data?.properties || []

    console.log('[Post Auth Workflow] Received user properties', {
      propertyCount: properties.length,
      propertyKeys: properties.map((p) => p.key),
    })

    // Helper to safely find property values by key
    const getProp = (key: string): string | null =>
      properties.find((p) => p.key === key)?.value || null

    const utmSource = getProp('kp_usr_utm_source')
    const utmCampaign = getProp('kp_usr_utm_campaign')
    const utmContent = getProp('kp_usr_utm_content')
    const utmMedium = getProp('kp_usr_utm_medium')
    const utmTerm = getProp('kp_usr_utm_term')

    console.log('[Post Auth Workflow] Extracted UTM parameters', {
      utmSource,
      utmCampaign,
      utmContent,
      utmMedium,
      utmTerm,
    })

    // Extract tenant slug from UTM data
    const tenantSlug = extractTenantFromUTM({
      utm_source: utmSource,
      utm_campaign: utmCampaign,
      utm_content: utmContent,
      utm_term: utmTerm,
    })

    if (tenantSlug) {
      console.log('[Post Auth Workflow] Tenant extracted from UTM data', {
        tenantSlug,
        extractionStrategy: getTenantExtractionStrategy({
          utm_source: utmSource,
          utm_campaign: utmCampaign,
          utm_content: utmContent,
          utm_term: utmTerm,
        }),
      })

      // TODO: Call your backend API to sync user and tenant data
      // await syncUserToBackend({
      //   kindeUserId: userId,
      //   tenantSlug: tenantSlug,
      //   utmData: {
      //     utm_source: utmSource,
      //     utm_campaign: utmCampaign,
      //     utm_content: utmContent,
      //     utm_medium: utmMedium,
      //     utm_term: utmTerm,
      //   },
      // });

      console.log(
        '[Post Auth Workflow] User authenticated with tenant context',
        {
          userId,
          tenantSlug,
        }
      )
    } else {
      console.warn('[Post Auth Workflow] No tenant found in UTM data', {
        userId,
        availableUTMParams: {
          utmSource,
          utmCampaign,
          utmContent,
          utmMedium,
          utmTerm,
        },
      })
    }
  } catch (error) {
    console.error('[Post Auth Workflow] Failed to process UTM data', {
      userId,
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    })
  }

  console.log('[Post Auth Workflow] Workflow completed', {
    userId,
    timestamp: new Date().toISOString(),
  })

  return event
}

// UTM extraction logic - tries multiple strategies
function extractTenantFromUTM(utmData: UTMData): string | null {
  // Strategy 1: UTM Campaign as tenant
  if (utmData.utm_campaign) {
    return utmData.utm_campaign
  }

  // Strategy 2: UTM Content as tenant
  if (utmData.utm_content) {
    return utmData.utm_content
  }

  // Strategy 3: UTM Source as tenant
  if (utmData.utm_source) {
    return utmData.utm_source
  }

  // Strategy 4: UTM Term as tenant
  if (utmData.utm_term) {
    return utmData.utm_term
  }

  return null
}

// Helper function to determine which strategy was used for tenant extraction
function getTenantExtractionStrategy(utmData: UTMData): string {
  if (utmData.utm_campaign) {
    return 'utm_campaign'
  }
  if (utmData.utm_content) {
    return 'utm_content'
  }
  if (utmData.utm_source) {
    return 'utm_source'
  }
  if (utmData.utm_term) {
    return 'utm_term'
  }
  return 'none'
}
