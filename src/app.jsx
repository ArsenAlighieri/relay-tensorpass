import {McpToolSource} from '@tensorpass/aiconnect'
import {registerReadOnly} from './webmcp.mjs'
const source=new McpToolSource('/api/mcp','relay',{announce:false})
const inventory=await source.listTools()
document.body.textContent=inventory.map(tool=>tool.name).join(' ')
await registerReadOnly(source)
