import {useSyncExternalStore} from 'react'
import {Session} from './session.js'

export const session=new Session()
export const useSession=()=>useSyncExternalStore(session.subscribe,session.snapshot)
