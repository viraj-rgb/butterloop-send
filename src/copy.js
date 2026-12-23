// Wording that depends on where the interface runs. scripts/local-review.mjs swaps this file for the offline preview.
export const siteName=location.host
export const pairLink=code=>location.origin+'/#pair='+code
export const scanHint='Point the camera at this square.'
export const privacyNote='Private & encrypted'
export const howToPair='Scan the square with a phone camera, or open this page on the second device and type the six digits. Codes last five minutes.'
export const howItTravels='Files and text go from one browser to the other over an encrypted WebRTC connection, straight across when the networks allow it. When they don’t, a Cloudflare relay passes the encrypted data along without being able to read it or keep it. The server only introduces the two devices, using a short-lived record that holds the pairing code and connection details. It never sees your files or messages.'
// Runs when someone tries to send before a device is connected.
export const onNeedsDevice=()=>{}
