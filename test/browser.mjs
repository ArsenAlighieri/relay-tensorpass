import {serve} from '../preview.mjs'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const server=serve()
const browser=await chromium.launch()
try {
 const page=await browser.newPage()
 page.on('pageerror',console.error)
 await page.goto('http://127.0.0.1:4173')
 await page.getByText(/read_metrics/).waitFor({timeout:6000})
 assert((await page.locator('body').innerText()).includes('propose_recovery'))
}finally{await browser.close();server.close()}