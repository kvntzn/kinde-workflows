// import {
//   accessTokenCustomClaims,
//   idTokenCustomClaims,
//   WorkflowSettings,
//   WorkflowTrigger,
//   createKindeAPI,
//   onUserTokenGeneratedEvent,
// } from '@kinde/infrastructure'

// /**
//  * UTM Tenant Assignment Workflow
//  * Triggered when user tokens are generated.
//  * Adds tenant and UTM data as custom claims in issued tokens.
//  */
// export const workflowSettings: WorkflowSettings = {
//   id: 'utmTenantAssignment',
//   name: 'UTM Tenant Assignment',
//   trigger: WorkflowTrigger.UserTokenGeneration,
//   bindings: {
//     'kinde.accessToken': {},
//     'kinde.idToken': {},
//     'kinde.env': {},
//     'kinde.fetch': {},
//     'kinde.mfa': {},
//     url: {},
//   },
// }

// // Type definitions
// interface UserProperty {
//   key: string
//   value: string
// }

// interface UserPropertiesResponse {
//   data?: {
//     properties?: UserProperty[]
//   }
// }

// interface UTMData {
//   utm_source?: string | null
//   utm_campaign?: string | null
//   utm_content?: string | null
//   utm_medium?: string | null
//   utm_term?: string | null
// }

// interface TokenClaims {
//   tenant_slug?: string
//   utm_source?: string
//   utm_campaign?: string
//   utm_content?: string
//   utm_medium?: string
//   utm_term?: string
//   assignment_timestamp?: string
// }

// export default async function Workflow(event: onUserTokenGeneratedEvent) {
//   const userId = event.context.user.id

//   console.log('[UTM Workflow] Starting workflow for user', {
//     userId,
//     timestamp: new Date().toISOString(),
//   })

//   const kindeAPI = await createKindeAPI(event)

//   try {
//     console.log('[UTM Workflow] Fetching user properties from Kinde API')

//     // Fetch user properties (contains UTM data)
//     const response = (await kindeAPI.get({
//       endpoint: `users/${userId}/properties`,
//     })) as UserPropertiesResponse

//     // Parse the array of properties
//     const properties = response?.data?.properties || []

//     console.log('[UTM Workflow] Received user properties', {
//       propertyCount: properties.length,
//       propertyKeys: properties.map((p) => p.key),
//     })

//     // Helper to safely find property values by key
//     const getProp = (key: string): string | null =>
//       properties.find((p) => p.key === key)?.value || null

//     const utmSource = getProp('kp_usr_utm_source')
//     const utmCampaign = getProp('kp_usr_utm_campaign')
//     const utmContent = getProp('kp_usr_utm_content')
//     const utmMedium = getProp('kp_usr_utm_medium')
//     const utmTerm = getProp('kp_usr_utm_term')

//     console.log('[UTM Workflow] Extracted UTM parameters', {
//       utmSource,
//       utmCampaign,
//       utmContent,
//       utmMedium,
//       utmTerm,
//     })

//     // Extract tenant slug from UTM data
//     const tenantSlug = extractTenantFromUTM({
//       utm_source: utmSource,
//       utm_campaign: utmCampaign,
//       utm_content: utmContent,
//       utm_term: utmTerm,
//     })

//     if (tenantSlug) {
//       console.log('[UTM Workflow] Tenant extracted from UTM data', {
//         tenantSlug,
//         extractionStrategy: getTenantExtractionStrategy({
//           utm_source: utmSource,
//           utm_campaign: utmCampaign,
//           utm_content: utmContent,
//           utm_term: utmTerm,
//         }),
//       })
//     } else {
//       console.warn('[UTM Workflow] No tenant found in UTM data', {
//         userId,
//         availableUTMParams: {
//           utmSource,
//           utmCampaign,
//           utmContent,
//           utmMedium,
//           utmTerm,
//         },
//       })
//     }

//     // Add custom claims to both tokens
//     const accessToken = accessTokenCustomClaims<TokenClaims>()
//     const idToken = idTokenCustomClaims<TokenClaims>()

//     const assignmentTimestamp = new Date().toISOString()

//     let claimsAdded = 0

//     if (tenantSlug) {
//       accessToken.tenant_slug = tenantSlug
//       idToken.tenant_slug = tenantSlug
//       claimsAdded++
//     }

//     if (utmSource) {
//       accessToken.utm_source = utmSource
//       idToken.utm_source = utmSource
//       claimsAdded++
//     }

//     if (utmCampaign) {
//       accessToken.utm_campaign = utmCampaign
//       idToken.utm_campaign = utmCampaign
//       claimsAdded++
//     }

//     if (utmContent) {
//       accessToken.utm_content = utmContent
//       idToken.utm_content = utmContent
//       claimsAdded++
//     }

//     if (utmMedium) {
//       accessToken.utm_medium = utmMedium
//       idToken.utm_medium = utmMedium
//       claimsAdded++
//     }

//     if (utmTerm) {
//       accessToken.utm_term = utmTerm
//       idToken.utm_term = utmTerm
//       claimsAdded++
//     }

//     // Always include a timestamp for when the assignment occurred
//     accessToken.assignment_timestamp = assignmentTimestamp
//     idToken.assignment_timestamp = assignmentTimestamp
//     claimsAdded++

//     console.log('[UTM Workflow] Successfully added custom claims to tokens', {
//       userId,
//       claimsAdded,
//       tenantSlug,
//       utmSource,
//       utmCampaign,
//       utmContent,
//       utmMedium,
//       utmTerm,
//       assignmentTimestamp,
//     })
//   } catch (error) {
//     console.error('[UTM Workflow] Failed to process UTM data', {
//       userId,
//       error: error instanceof Error ? error.message : String(error),
//       stack: error instanceof Error ? error.stack : undefined,
//     })
//   }

//   console.log('[UTM Workflow] Workflow completed', {
//     userId,
//     timestamp: new Date().toISOString(),
//   })

//   return event
// }

// // UTM extraction logic - tries multiple strategies
// function extractTenantFromUTM(utmData: UTMData): string | null {
//   // Strategy 1: UTM Campaign as tenant
//   if (utmData.utm_campaign) {
//     return utmData.utm_campaign
//   }

//   // Strategy 2: UTM Content as tenant
//   if (utmData.utm_content) {
//     return utmData.utm_content
//   }

//   // Strategy 3: UTM Source as tenant
//   if (utmData.utm_source) {
//     return utmData.utm_source
//   }

//   // Strategy 4: UTM Term as tenant
//   if (utmData.utm_term) {
//     return utmData.utm_term
//   }

//   return null
// }

// // Helper function to determine which strategy was used for tenant extraction
// function getTenantExtractionStrategy(utmData: UTMData): string {
//   if (utmData.utm_campaign) {
//     return 'utm_campaign'
//   }
//   if (utmData.utm_content) {
//     return 'utm_content'
//   }
//   if (utmData.utm_source) {
//     return 'utm_source'
//   }
//   if (utmData.utm_term) {
//     return 'utm_term'
//   }
//   return 'none'
// }
