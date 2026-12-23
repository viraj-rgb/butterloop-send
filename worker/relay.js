// Short-lived access to Cloudflare's relay, for devices whose networks block a direct connection.
// The relay only passes on encrypted data. The two browsers hold the keys and the three words prove it.
const HOURS=4
const WANTED=['turn:turn.cloudflare.com:3478?transport=udp','turn:turn.cloudflare.com:80?transport=tcp','turns:turn.cloudflare.com:443?transport=tcp']

export const relayFrom=(env,request=fetch)=>async()=>{
 if(!env.TURN_KEY_ID||!env.TURN_KEY_API_TOKEN)return null
 const response=await request(`https://rtc.live.cloudflare.com/v1/turn/keys/${env.TURN_KEY_ID}/credentials/generate-ice-servers`,{
  method:'POST',
  headers:{Authorization:`Bearer ${env.TURN_KEY_API_TOKEN}`,'Content-Type':'application/json'},
  body:JSON.stringify({ttl:HOURS*3600}),
  signal:AbortSignal.timeout(4000)
 })
 if(!response.ok)throw Error('Relay access failed with '+response.status)
 const {iceServers}=await response.json()
 const {urls,username,credential}=iceServers.find(server=>server.username)
 return [{urls:urls.filter(url=>WANTED.includes(url)),username,credential}]
}
