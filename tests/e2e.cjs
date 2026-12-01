// End-to-end check of the whole loop in a real browser:
// agent signs up -> creates a viewing -> client opens the link and replies -> agent sees it.
//
//   BASE_URL=http://127.0.0.1:3000 node tests/e2e.cjs
//
// Needs Playwright (npm i -D playwright && npx playwright install chromium).
// Set SHOTS=/some/folder to keep screenshots of each step.
const { chromium, devices } = require('playwright')
const path = require('node:path')

const BASE = process.env.BASE_URL || 'http://127.0.0.1:3000'
const SHOTS = process.env.SHOTS || ''
const PHONE = process.env.TEST_PHONE || `0501${String(Date.now()).slice(-6)}`
const PASSWORD = 'correct horse battery'

let step = 0
const results = []
function ok(condition, message) {
  results.push({ ok: Boolean(condition), message })
  console.log(`${condition ? 'ok  ' : 'FAIL'} ${message}`)
  if (!condition) process.exitCode = 1
}
// Pages arrive in two parts (the frame first, then the data), so wait for
// what should be there instead of checking the instant the page loads.
async function seen(locator) {
  try {
    await locator.first().waitFor({ state: 'visible', timeout: 10000 })
    return true
  } catch {
    return false
  }
}
async function shot(page, name, options = {}) {
  // Every screen is checked on a phone: nothing may be wider than the screen.
  const fits = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)
  ok(fits, `"${name}" fits a phone screen without sideways scrolling`)
  if (!SHOTS) return
  step += 1
  await page.waitForTimeout(700) // let the pass finish changing colour
  await page.screenshot({ path: path.join(SHOTS, `${String(step).padStart(2, '0')}-${name}.png`), fullPage: true, ...options })
}

// Dubai clock helpers, so the test books sensible times whenever it runs.
function dubai(date) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Dubai', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(date)
  const get = (type) => parts.find((p) => p.type === type).value
  return { day: `${get('year')}-${get('month')}-${get('day')}`, time: `${get('hour')}:${get('minute')}` }
}
function quarter(date) {
  return new Date(Math.round(date.getTime() / 900000) * 900000)
}

;(async () => {
  const browser = await chromium.launch()
  const phone = devices['iPhone 13']
  const agentCtx = await browser.newContext({ ...phone })
  const clientCtx = await browser.newContext({ ...phone, locale: 'en-GB' })
  const agent = await agentCtx.newPage()
  const client = await clientCtx.newPage()
  const errors = []
  // Next.js keeps the previous screen in the page, hidden, so going back is
  // instant. Look only at what a person can actually see.
  for (const page of [agent, client]) {
    for (const find of ['getByLabel', 'getByRole', 'getByText', 'getByPlaceholder']) {
      const original = page[find].bind(page)
      page[find] = (...args) => original(...args).filter({ visible: true })
    }
  }
  for (const [who, page] of [['agent', agent], ['client', client]]) {
    page.on('pageerror', (e) => errors.push(`${who}: ${e.message}`))
    page.on('console', (m) => {
      if (m.type() === 'error' && !/tile\.openstreetmap|Failed to load resource/.test(m.text())) errors.push(`${who} console: ${m.text()}`)
    })
  }

  // ---------------------------------------------------------------- home
  await agent.goto(BASE + '/')
  ok(await seen(agent.getByRole('heading', { name: 'One link for every viewing.' })), 'home page loads')
  await agent.getByRole('button', { name: "Confirm I'll be there" }).click()
  ok(await seen(agent.locator('.sign[data-state="confirmed"]')), 'the sample pass turns green when tapped')
  await shot(agent, 'home')

  // ------------------------------------------------------------- sign up
  await agent.goto(BASE + '/dashboard')
  ok(agent.url().endsWith('/sign-in'), 'signed-out agents are sent to sign in')
  await agent.goto(BASE + '/sign-up')
  await agent.getByLabel('Your name').fill('Rob Hale')
  await agent.getByLabel('WhatsApp number').fill(PHONE)
  await agent.getByLabel('Password').fill('short')
  await agent.getByLabel('Brokerage').fill('Sample Realty')
  await agent.getByLabel('BRN').fill('12345')
  await shot(agent, 'sign-up')
  await agent.getByLabel('Password').fill(PASSWORD)
  await agent.getByRole('button', { name: 'Create account' }).click()
  await agent.waitForURL('**/viewings/new**')
  ok(true, 'sign-up lands on the new viewing form')

  // -------------------------------------------------------- new viewing
  const tomorrow = dubai(new Date(Date.now() + 24 * 3600 * 1000)).day
  await agent.getByLabel('Building or project').fill('Burj Vista Tower 1')
  await agent.getByLabel('Unit').fill('Apt 2304')
  await agent.getByLabel('Area').fill('Downtown Dubai')
  await agent.getByLabel('One line the client will recognise').fill('2 bed, Burj Khalifa view')
  await agent.getByLabel('Google Maps link').fill('https://maps.google.com/?q=25.19702,55.27437')
  await agent.getByLabel('Google Maps link').blur()
  await agent.getByText('Pin found.').waitFor()
  ok(true, 'the pin is read from a pasted map link')
  await agent.getByRole('button', { name: 'Tomorrow' }).click()
  await agent.getByLabel('Time').selectOption('16:00')
  await agent.getByLabel('Length').selectOption('45')
  await agent.getByLabel('Name', { exact: true }).fill('Sara Khan')
  await agent.getByLabel('WhatsApp number').fill('07700 900123')
  await agent.getByRole('button', { name: 'Rent' }).click()
  await agent.getByRole('button', { name: 'Main lobby' }).click()
  await agent.getByRole('button', { name: 'Visitor parking' }).click()
  await agent.getByLabel('Getting in').fill('Tell security you are viewing 2304 with Rob')
  await agent.getByLabel('Ask them to bring Emirates ID or passport').check()
  await shot(agent, 'new-viewing-form')
  await agent.getByRole('button', { name: 'Save and get the link' }).click()
  ok(await seen(agent.getByText("Add the client's WhatsApp number with the country code")), 'a foreign number without its country code is caught before saving')
  ok((await agent.getByLabel('Building or project').inputValue()) === 'Burj Vista Tower 1', 'the form keeps what was typed after an error')
  await agent.getByLabel('WhatsApp number').fill('+44 7700 900123')
  await agent.getByRole('button', { name: 'Save and get the link' }).click()
  await agent.waitForURL(/\/viewings\/[0-9a-f-]{36}\?created=1/)
  ok(await seen(agent.getByText('The link is ready. Send it to Sara.')), 'the viewing is saved and the link is ready')
  ok((await agent.getByRole('button', { name: 'Mark done' }).count()) === 0, 'Mark done waits until the viewing has started')
  const waHref = await agent.getByRole('link', { name: 'Send to Sara on WhatsApp' }).getAttribute('href')
  ok(waHref.startsWith('https://wa.me/447700900123?text='), 'WhatsApp opens the chat with the client')
  const message = decodeURIComponent(waHref.split('text=')[1])
  const link = message.match(/https?:\/\/\S+\/v\/[A-Za-z0-9]{12}/)[0]
  ok(message.includes('Hi Sara') && /Tomorrow, \w{3} \d{1,2} \w{3} at 4:00 PM/.test(message) && message.includes('Rob Hale, Sample Realty'), 'the WhatsApp message has the name, the date written out, the time and the signature')
  await shot(agent, 'viewing-created')
  const viewingUrl = agent.url().split('?')[0]

  // --------------------------------------------------- client: the pass
  const passPath = link.replace(/^https?:\/\/[^/]+/, '')
  await client.goto(BASE + passPath)
  await client.getByRole('heading', { name: 'Burj Vista Tower 1' }).waitFor()
  ok(await client.locator('.sign-time').innerText() === '4:00 PM', 'the pass shows the time in Dubai time')
  ok(await seen(client.getByText('45 minutes, Dubai time')), 'the pass shows the length')
  ok(await seen(client.getByText('Main lobby')) && await seen(client.getByText('Visitor parking')), 'the pass shows the meeting point and parking')
  ok(await seen(client.getByText('Your Emirates ID or passport.')), 'the pass asks for ID')
  ok(await seen(client.getByText('Sample Realty, BRN 12345')), 'the pass shows the brokerage and BRN')
  const maps = await client.getByRole('link', { name: 'Google Maps', exact: true }).last().getAttribute('href')
  ok(maps === 'https://www.google.com/maps/dir/?api=1&destination=25.19702%2C55.27437', 'Google Maps opens with the route to the pin')
  const waze = await client.getByRole('link', { name: 'Waze' }).getAttribute('href')
  ok(waze === 'https://waze.com/ul?ll=25.19702%2C55.27437&navigate=yes', 'Waze opens with navigation to the pin')
  ok((await client.locator('meta[name="robots"]').getAttribute('content')).includes('noindex'), 'passes are kept out of search engines')
  ok((await client.title()) === 'Viewing: Burj Vista Tower 1', 'the link preview title names the property')
  const ogDescription = await client.locator('meta[property="og:description"]').getAttribute('content')
  ok(/, 4:00 PM, Dubai time\. Directions, parking and where to meet\.$/.test(ogDescription), 'the link preview line reads naturally')
  ok((await client.getByRole('link', { name: '© OpenStreetMap contributors' }).getAttribute('href')) === 'https://www.openstreetmap.org/copyright', 'the map credits OpenStreetMap as its licence requires')
  const passHeaders = (await client.request.get(BASE + passPath)).headers()
  ok(passHeaders['x-frame-options'] === 'DENY' && passHeaders['x-content-type-options'] === 'nosniff', 'pages cannot be framed by other sites')
  await shot(client, 'pass-scheduled')

  await client.getByRole('button', { name: "Confirm I'll be there" }).click()
  await client.locator('.sign[data-state="confirmed"]').waitFor()
  await client.getByText('See you there.').waitFor()
  ok(true, 'the client confirms with one tap')
  await shot(client, 'pass-confirmed')

  await agent.goto(BASE + '/dashboard')
  ok(await seen(agent.locator('.chip[data-state="confirmed"]', { hasText: 'Confirmed' })), 'the agent sees Confirmed on the dashboard')
  ok(await seen(agent.getByText('Burj Vista Tower 1, Apt 2304')), 'the dashboard lists the viewing')
  await shot(agent, 'dashboard-confirmed')

  // ---------------------------------------------- client asks to reschedule
  await client.getByRole('button', { name: 'Ask for another time' }).click()
  await client.getByLabel('When suits you better?').fill('Tomorrow after 6 pm')
  await client.getByRole('button', { name: 'Send request' }).click()
  await client.locator('.sign[data-state="reschedule_requested"]').waitFor()
  await client.getByText('Your request is saved.').waitFor()
  const tellHref = await client.getByRole('link', { name: 'Tell Rob on WhatsApp' }).getAttribute('href')
  ok(tellHref.startsWith('https://wa.me/971') && decodeURIComponent(tellHref).includes('Tomorrow after 6 pm'), 'the client can send the request to the agent on WhatsApp')
  await shot(client, 'pass-reschedule-requested')

  await agent.goto(viewingUrl)
  ok(await seen(agent.getByText('Sara asked for another time')) && await seen(agent.getByText('Tomorrow after 6 pm').first()), 'the agent sees the request and the note')
  await shot(agent, 'viewing-reschedule-request')
  await agent.getByRole('link', { name: 'Change the time' }).click()
  await agent.waitForURL('**/edit')
  await agent.getByLabel('Time').selectOption('18:30')
  await agent.getByLabel('Parking').fill('Valet at the main drop-off')
  await agent.getByRole('button', { name: 'Save changes' }).click()
  await agent.waitForURL(/\?saved=1/)
  ok(await seen(agent.locator('.chip', { hasText: 'Awaiting reply' })), 'a new time puts the viewing back to awaiting reply')
  const newTime = decodeURIComponent(await agent.getByRole('link', { name: 'Send to Sara on WhatsApp' }).getAttribute('href'))
  ok(newTime.includes('the new time for your viewing') && newTime.includes('6:30 PM'), 'the next WhatsApp message announces the new time')
  ok(await seen(agent.getByText(/You moved it to \w{3} \d{1,2} \w{3}, 6:30 PM/)), 'the activity log says which day and time it moved to')

  await client.reload()
  await client.getByRole('heading', { name: 'Burj Vista Tower 1' }).waitFor()
  ok(await client.locator('.sign-time').innerText() === '6:30 PM', 'the same link now shows the new time')
  ok(await seen(client.getByText('Valet at the main drop-off')), 'the same link shows the corrected parking')
  await client.getByRole('button', { name: "Confirm I'll be there" }).click()
  await client.locator('.sign[data-state="confirmed"]').waitFor()

  // --------------------------------------------------- other languages
  await client.goto(BASE + passPath + '?lang=ar')
  await client.locator('[dir="rtl"] .sign').waitFor()
  ok(await seen(client.getByText('تم التأكيد')), 'the pass reads in Arabic, right to left')
  await shot(client, 'pass-arabic')
  await client.goto(BASE + passPath + '?lang=ru')
  ok(await seen(client.getByText('Подтверждено')), 'the pass reads in Russian')
  ok(await client.locator('.sign-time').innerText() === '18:30', 'Russian uses the 24-hour clock')
  await shot(client, 'pass-russian')

  // -------------------------------------------- calendar file and preview
  const ics = await client.request.get(BASE + passPath + '/calendar')
  const icsBody = await ics.text()
  ok(ics.ok() && icsBody.includes('BEGIN:VEVENT') && icsBody.includes('SUMMARY:Viewing: Burj Vista Tower 1') && /DTSTART:\d{8}T143000Z/.test(icsBody), 'the calendar file has the right time (18:30 Dubai is 14:30 UTC)')
  ok(icsBody.split('\r\n').every((line) => Buffer.byteLength(line) <= 75), 'calendar lines stay within 75 bytes, as calendar apps expect')
  const og = await client.request.get(BASE + passPath + '/opengraph-image')
  ok(og.ok() && og.headers()['content-type'] === 'image/png', 'the WhatsApp preview picture is generated')
  if (SHOTS) require('node:fs').writeFileSync(path.join(SHOTS, 'preview-image.png'), await og.body())

  // ---------------------------- a tour: same client, a home starting soon
  await agent.goto(viewingUrl)
  await agent.getByRole('link', { name: 'Next home for Sara' }).click()
  await agent.waitForURL('**/viewings/new**')
  ok((await agent.getByLabel('Name', { exact: true }).inputValue()) === 'Sara Khan', 'copying a viewing keeps the client')
  const soon = dubai(quarter(new Date(Date.now() + 20 * 60000)))
  await agent.getByLabel('Building or project').fill('Act One Act Two')
  await agent.getByLabel('Area').fill('Downtown Dubai')
  await agent.locator('#day').fill(soon.day)
  // Times outside the form's 6 am to midnight list still need to work for this test.
  await agent.locator('#time').evaluate((select, value) => {
    if (![...select.options].some((o) => o.value === value)) select.add(new Option(value, value))
  }, soon.time)
  await agent.getByLabel('Time').selectOption(soon.time)
  await agent.getByRole('button', { name: 'Save and get the link' }).click()
  await agent.waitForURL(/\/viewings\/[0-9a-f-]{36}\?created=1/)
  const soonMessage = decodeURIComponent(await agent.getByRole('link', { name: 'Send to Sara on WhatsApp' }).getAttribute('href'))
  const soonPath = soonMessage.match(/\/v\/[A-Za-z0-9]{12}/)[0]
  const soonUrl = agent.url().split('?')[0]

  await client.goto(BASE + soonPath)
  await client.getByRole('heading', { name: 'Act One Act Two' }).waitFor()
  ok(await seen(client.getByRole('button', { name: "I've arrived" })), 'close to the start, the client can say they have arrived')
  await client.getByRole('button', { name: 'Running late' }).click()
  await client.getByRole('button', { name: '10 min' }).click()
  await client.getByText('Noted: about 10 min late.').first().waitFor()
  ok(true, 'the client reports running late')
  await shot(client, 'pass-running-late')
  await agent.goto(BASE + '/dashboard')
  ok(await seen(agent.locator('.chip[data-state="late"]', { hasText: '10 min late' })), 'the agent sees who is running late')
  await shot(agent, 'dashboard-late')
  await client.getByRole('button', { name: "I've arrived" }).click()
  await client.getByText("Noted: you've arrived.").waitFor()
  await client.getByRole('heading', { name: 'How was the viewing?' }).waitFor()
  await client.getByRole('button', { name: "I'm interested" }).click()
  await client.getByPlaceholder('Anything to add? (optional)').fill('Loved the view. Is the price negotiable?')
  await client.getByRole('button', { name: 'Send feedback' }).click()
  await client.getByText('Thanks. Rob will see your feedback.').waitFor()
  ok(true, 'after arriving, the client leaves feedback')
  await shot(client, 'pass-feedback')

  await agent.goto(soonUrl)
  ok(await seen(agent.getByText("Sara's feedback: Interested")) && await seen(agent.getByText('Loved the view').first()), 'the agent sees the feedback')
  ok(await seen(agent.locator('.chip', { hasText: 'Done' })), 'feedback marks the viewing done')
  ok(await seen(agent.getByText('Sara opened the link')), 'the activity log shows the link was opened')
  await shot(agent, 'viewing-feedback')

  // ----------------------------------------------------- cancel, delete
  await agent.goto(viewingUrl)
  await agent.getByRole('button', { name: 'Cancel this viewing' }).click()
  await agent.locator('.chip', { hasText: 'Cancelled' }).waitFor()
  const cancelHref = decodeURIComponent(await agent.getByRole('link', { name: 'Tell Sara on WhatsApp' }).getAttribute('href'))
  ok(cancelHref.startsWith('https://wa.me/447700900123?text=') && cancelHref.includes('your viewing is cancelled'), 'after cancelling, one tap tells the client')
  await client.goto(BASE + passPath)
  await client.locator('.sign[data-state="cancelled"]').waitFor()
  ok(await seen(client.getByText('Rob cancelled this viewing')), 'a cancelled viewing shows as cancelled on the link')
  await shot(client, 'pass-cancelled')
  await agent.getByText('Delete', { exact: true }).click()
  await agent.getByRole('button', { name: 'Delete for good' }).click()
  await agent.waitForURL('**/dashboard')
  await client.reload()
  ok(await seen(client.getByText("This link isn't active")), 'a deleted viewing switches the link off')
  ok((await client.locator('meta[property="og:description"]').getAttribute('content')) === 'The viewing may have been removed. Ask your agent for a new link.', "a dead link's preview says so")

  // ------------------------------------------------- profile, sign out/in
  await agent.goto(BASE + '/profile')
  await agent.getByLabel('Brokerage').fill('Second Realty')
  await agent.getByRole('button', { name: 'Save profile' }).click()
  await agent.getByText('Saved. Your passes show the new details straight away.').waitFor()
  await client.goto(BASE + soonPath)
  ok(await seen(client.getByText('Second Realty, BRN 12345')), 'profile changes show on existing passes')
  await shot(agent, 'profile')
  await agent.getByRole('button', { name: 'Sign out' }).click()
  await agent.waitForURL('**/sign-in')
  await agent.getByLabel('WhatsApp number').fill(PHONE)
  await agent.getByLabel('Password').fill('wrong password')
  await agent.getByRole('button', { name: 'Sign in' }).click()
  await agent.getByText('Wrong number or password').waitFor()
  ok(true, 'a wrong password is refused')
  await agent.getByLabel('WhatsApp number').fill(PHONE)
  await agent.getByLabel('Password').fill(PASSWORD)
  await agent.getByRole('button', { name: 'Sign in' }).click()
  await agent.waitForURL('**/dashboard')
  ok(await seen(agent.getByRole('heading', { name: 'Viewings' })), 'the agent signs back in')

  // A desktop look at the two screens agents will also open on a laptop.
  if (SHOTS) {
    const desk = await browser.newContext({ viewport: { width: 1280, height: 900 }, storageState: await agentCtx.storageState() })
    const page = await desk.newPage()
    await page.goto(BASE + '/dashboard')
    await page.getByRole('heading', { name: 'Viewings' }).waitFor()
    await shot(page, 'desktop-dashboard')
    const fresh = await browser.newContext({ viewport: { width: 1280, height: 900 } })
    const home = await fresh.newPage()
    await home.goto(BASE + '/')
    await shot(home, 'desktop-home')
    await desk.close()
    await fresh.close()
  }

  ok(errors.length === 0, `no browser errors${errors.length ? ': ' + errors.join(' | ') : ''}`)
  await browser.close()
  const failed = results.filter((r) => !r.ok).length
  console.log(failed ? `\n${failed} of ${results.length} checks FAILED` : `\nall ${results.length} checks passed`)
})().catch((error) => {
  console.error('FAIL (test stopped):', error.message.split('\n').slice(0, 6).join('\n'))
  process.exit(1)
})
