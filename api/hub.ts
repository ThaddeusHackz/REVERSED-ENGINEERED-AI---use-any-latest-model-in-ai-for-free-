import { handleHub } from '../server/hub.js'

export function POST(request: Request) {
  return handleHub(request, process.env)
}
