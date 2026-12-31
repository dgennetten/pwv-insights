export interface BlogEntry {
  id: number
  date: string  // YYYY-MM-DD
  content: string
}

// Add new entries at the END with a higher id — the modal shows the latest first.
export const BLOG_ENTRIES: BlogEntry[] = [
  {
    id: 1,
    date: '2026-05-30',
    content: "OK, a bit nerdy — but I wanted a way to surface the latest app changes directly to you. Rather than hunting through a changelog, you'll see a note here whenever something meaningful ships. I liked the idea enough that I'm planning to bring it to my other apps too. More to come! — KDG",
  },
  {
    id: 2,
    date: '2026-05-31',
    content: "NEW OFFLINE DATA LOGGER — Inspired by the PWV trail reporting task, the new Data Logger makes it easy to track most of the observations you make on your pocket notepad, with the immediate benefit that all entries are geo-located! At any time, you can pop up a map of your log so far. When you're finished, an email can be sent to you with all the info — summarized and detailed — including a link to a permanently available interactive map/list. Give it a try! Count the people & trees in your backyard or neighborhood! And Send Feedback. — KDG (v1.1)",
  },
  {
    id: 3,
    date: '2026-06-02',
    content: `NEW TRAIL DATA AND FEATURES!! — Two big areas got an upgrade today:\n\n🗺️ TRAILS MAP — Head to the Trails page and open the map. Trail routes are now drawn as lines on the map (sourced from OpenStreetMap). Tap any trailhead marker and the popup now shows difficulty, one-way distance, and icons for dogs/bikes/stock, plus a direct link to the official PWV trail description PDF.\n\n📍 DATA LOGGER — Before you start logging, use the new Trail selector at the top to pick your worksite. Once selected:\n• The Distance Tracker shows your along-the-path distance from the trailhead, updating live as you move.\n• The map (Show Map button) now marks the trailhead with a green TH badge, draws the trail route, shows a blue dot at your current GPS position, and displays a "X mi from trailhead" overlay.\n\n— KDG (v1.7.0)`,
  },
  {
    id: 4,
    date: '2026-06-03',
    content: `TRAIL CONDITIONS SUMMARY — On the Trails page, each trail detail now shows a generated summary of recent patrol conditions. It pulls the last three patrol reports and uses Claude (Anthropic's AI) to distill the key observations into a concise paragraph — trail conditions, hazards, wildlife, visitor behavior, maintenance needs. Summaries are cached and only regenerate when new reports arrive, so the cost is minimal. (Thank you Chris Brown for inspiring this feature!)\n\nAlso: trail names on the My Schedule page are now clickable links — tap any trail name to jump straight to its detail page. — KDG (v1.8.0)`,
  },
  {
    id: 5,
    date: '2026-06-07',
    content: `DATA LOGGER SESSION RECOVERY — I was out tracking yesterday and lost data mid-session while fumbling around on my phone. I've added robust session recovery: if the app closes before you end a session, the next time you open it you'll be offered to resume right where you left off.\n\nAlso: the Data Logger is now available to non-members — no sign-in required. Anyone can track and get an emailed report. — KDG (v1.13.0)`,
  },
  {
    id: 6,
    date: '2026-06-22',
    content: `NEW MEMBERS TAB — All names throughout the app are now hyperlinked for easy lookup in the new Members tab. Browser back button/swipe to return. Report IDs on the Reports tab are also hyperlinked to CLRD.org.\n\nUPDATE: The member card now does more — tap a phone number to call or an email to compose, and tap an address to open it in Google Maps. Each member also shows this-season stats (patrols, trees, hikers contacted/seen), how their patrol days compare to the club average, and a list of recent patrols linking to the full reports. — KDG (v1.19.0, expanded v1.28.0)`,
  },
  {
    id: 7,
    date: '2026-07-06',
    content: `GPS-TAGGED PHOTOS — The Data Logger now supports geotagged notes with photos! Tap the camera button on the Notes & Photos card to snap a picture — whatever note you've typed becomes its caption. Photos are geo-located and show up as tappable camera markers on your log map (with thumbnails), plus links in the emailed report. Give it a quick test around your neighborhood! — KDG (v1.25.0)`,
  },
  {
    id: 8,
    date: '2026-07-21',
    content: `OFFLINE MULTI-TRAIL — ROCK SOLID NOW — With a week-long llama trek into the wilderness coming up, I put the Data Logger through its paces off the grid and squashed a cluster of bugs. The big ones: reports queued offline could quietly overwrite each other on reconnect (so you'd lose some) — fixed; switching trails now cleanly finishes the trail you're leaving as its own report and starts fresh on the next; and the queue no longer piles up stale "sent" entries.\n\nThere's also a new sticky banner up top whenever reports are still saved on your phone waiting to send — your cue not to clear data or delete the app until they're gone. And check the refreshed Usage Tips ("Working offline / multiple trails") before you head out of range. GPS works great with no signal — see you on the trail. I really appreciate all of the recent feedback! — KDG (v1.39.0)`,
  },
  {
    id: 9,
    date: '2026-08-01',
    content: `THREE NEW THINGS TO PLAY WITH —\n\n🪵 SAWYER SLICE (experimental) — The Trees count tells you how many trees were cleared, but not how much muscle it took — five massive blowdowns are a whole different day than five little saplings. So I've added an experimental effort metric I'm calling Sawyer Slice: an estimate of the total square meters of wood you sawed through, based on each tree's size class. Big logs count for a lot more than little ones, so it's a much better read on effort than a raw count. (It now also factors in the odds a big tree needs a second cut to clear the trail — the bigger the log, the more likely two cuts, so heavy blowdowns get a little extra credit.) Find it as a new tab under the Work category on the Leaderboards, and switch it on as a Dashboard KPI card in Settings → Activity Dashboard (it's off by default). Season-to-Date is a good place to watch it.\n\n📍 DATA LOGGER — "ON TRAIL" — Pick a trail in the Data Logger and a third status light joins Online and GPS up top: On Trail. Green when you're on the selected trail, red when you've wandered off, gray when it can't tell yet. Just below the trail dropdown are two live readouts — Distance from trail head (measured along the trail path when you're on it, or straight-line with a * when you're off) and Distance on trail (how much of the trail you've actually covered). Tap the new Map button beside the dropdown to see the trail route with your live location. You can tune how far off-trail still counts as "on trail" in Settings → Data Logger → On-trail distance (default 200 ft). As always, it all works with no cell signal.\n\n📋 AI TRIP SUMMARY — Over on the Reports tab, tick the checkboxes for a string of patrols — a whole trip's worth — and tap Generate Summary Report. You get exact totals (trees cleared, trees by size, brushing, and a by-trail breakdown) plus an upbeat, newsletter-style recap of each day's adventure. Perfect for a trip writeup or just reliving the outing. Give it a spin and Send Feedback! — KDG (v1.41.0; Sawyer Slice 2-cut factor added v1.42.0)`,
  },
  {
    id: 10,
    date: '2026-08-20',
    content: `NEW — MUST-INSTALL — NATIONAL FOREST & GRASSLANDS APP — The US Forest Service's NEW mobile app is a must-install for anyone getting out in the Canyon Lakes district. Grab it here: https://www.fs.usda.gov/visit/maps/mobile-app — KDG`,
  },
  {
    id: 11,
    date: '2026-08-21',
    content: `NEW DASHBOARD KPI — TREES TOTAL — There's a new card on the Activity Dashboard: Trees Total. It's the straight, undivided count of trees cleared — the whole pile, not split among the crew. That's the difference from the existing Trees Cleared card: when you filter the dashboard down to a single member, Trees Cleared shows that person's fair share of each group effort, while Trees Total credits everyone on the report the full count. Org-wide, the two read the same. It's on by default — if you'd rather not see it, switch it off any time in Settings → Activity Dashboard.\n\nP.S. — If you haven't already, you might want to try out Sawyer Slice too — the effort metric that weights each tree by its size. Turn it on in Settings → Activity Dashboard. — KDG (v1.46.0)`,
  },
  {
    id: 12,
    date: '2026-08-31',
    content: `MAJOR LOGGER UPDATE — A batch of Data Logger improvements landed today, several straight from your field feedback:\n\n👥 PEOPLE (was "Hikers") — The counter now tracks what folks were doing, not just that you saw them. Pick an activity — Hike, Bpack, Bike, Hunt, Fish, or Stock — and the Seen/Contacted taps apply to that category. Small tallies below keep a running breakdown, and the emailed report now splits People out by activity.\n\n🐕 DOGS — A new card with two quick taps: On Leash and Off Leash. Logged, mapped, and rolled into the report like everything else.\n\n🪵 TREES — The card now shows a grand Total right in the header (alongside the Cleared/Noted toggle), and that total is included in the emailed report too.\n\n⚡ FASTER TAPS — Several of you noticed the counters could lag a beat or two before ticking up. Fixed — taps register instantly now by reusing the live GPS fix instead of waiting on a fresh read.\n\n↩️ DEEPER UNDO — Undo now remembers your last three entries, not just one, and tucks itself away when there's nothing left to undo.\n\n🧭 LAYOUT — The Distance Tracker now sits right under the Trail selector, with Notes & Photos just beneath it — the tools you reach for most are up top.\n\nGive it all a spin and Send Feedback! — KDG (v1.48.1)`,
  },
  {
    id: 13,
    date: '2026-09-14',
    content: `DATA LOGGER, REBUILT — The Data Logger just got its biggest overhaul yet. The whole screen now revolves around three big buttons:\n\n🟢 START TRACKING — Nothing logs until you tap Start, so no more stray taps before you're on trail. Once you're rolling, a live card up top shows your elapsed time, distance traveled along the trail, distance from the trailhead, average pace, and the On-Trail light — all driven by one always-on GPS tracker running at high accuracy.\n\n🔴 STOP & SEND — One tap ends the outing, saves it, and emails your report with the map, then resets the logger for next time. Out of signal? It quietly queues and sends the moment you reconnect.\n\n🔵 SHOW MAP — Your actual route is now drawn as a red breadcrumb trail — the real path you walked, not just the trailhead and endpoints — on both the live map and the emailed report.\n\nA few more things that rode along with it:\n\n🥾 SWITCHING TRAILS IS AUTOMATIC — Pick a new worksite mid-patrol and the logger closes out the trail you're leaving as its own section and starts fresh, all in one continuous report.\n\n📥 OFFLINE MAPS — You can now download a trail's map ahead of time (the Download button on any trail map, or Settings → Data Logger). The basemap is then guaranteed to be there with zero signal — no more blank gray tiles deep in the wilderness.\n\nTake it for a spin around the neighborhood and Send Feedback. See you on the trail! — KDG (v1.50.0)`,
  },
  {
    id: 14,
    date: '2026-10-29',
    content: `MEADOWS SNOW TRAIL ON THE MAP — The worksite listed as just "Meadows" is now shown as Meadows Snow Trail (USFS #977.2, the Meadow Snow winter route off Hwy 14 near Joe Wright). Its route is now drawn on the Trails map, using official Forest Service trail data, and it can be picked in the Data Logger. — KDG (v1.50.1)\n\nNOTE: Meadows Snow Trail is a Nordic Ranger trail; not yet a PWV trail`,
  },
  {
    id: 15,
    date: '2026-11-18',
    content: `SMARTER BREADCRUMBS + TWO KINDS OF DISTANCE — Two Data Logger upgrades today, both about getting your route and mileage right:\n\n🗺️ NO MORE SHORTCUTS ACROSS THE MAP — Your phone puts the app to sleep when the screen locks or you switch to another app, and GPS goes quiet until you come back. That used to leave long, straight red lines slicing across switchbacks on your breadcrumb. Now, when there's a gap and you were on the trail at both ends, the logger assumes you stayed on the trail and draws that stretch along the trail's route instead — shown as a dashed red line, so you can always tell what was inferred from what GPS actually recorded. The pace chart fills those gaps the same way, so they no longer show up as a false slow spike.\n\n📏 TRAIL COVERED vs. TRAVELED ON TRAIL — The live card now shows two distances. Trail covered is how much of the trail you've been on: hike 3 miles out and 3 back, and that's 3 miles of trail covered. Traveled on trail is how far you actually walked along it — 6 miles in that example. On a one-way trip the two match. Trail covered now counts in either direction too, so starting mid-trail and heading toward the trailhead first is no longer missed. Average pace is based on distance traveled, so an out-and-back no longer looks twice as slow. Both numbers appear in the emailed report and on the saved map. (In Sport mode, the big Distance card shows distance traveled.)\n\nGive it a spin and Send Feedback! — KDG (v1.51.0)`,
  },
  {
    id: 16,
    date: '2026-12-17',
    content: `MEMBERS TAB REFRESH + A FEW QUALITY-OF-LIFE UPDATES — The Members tab got a nice upgrade today, along with a handful of smaller improvements around the app:\n\n👥 MEMBERS TAB\n• Member Highlights — Open the Members tab and, before you even start typing, you'll see a list of highlighted active members with large photos alongside their name and season activity (patrols and hours, or their most recent patrol). Tap any card to jump straight to their full contact and season profile — a great way to put faces to names around the club.\n• Pick what's highlighted — Head to Settings → Members to switch highlights on or off, or pick how they're chosen: Random active members, Most active this season, or Most recently active.\n• One-tap clear — The Member Lookup search box now has a small "×" button on the right once you start typing, so you can clear a lookup and jump back to the highlights with a single tap.\n\n✨ AROUND THE REST OF THE APP\n• My Schedule — Both Upcoming and Completed tables now use the same two-row Date / ID first column as the trail patrol tables. On Completed rows, tap the green #ID link (or anywhere on the row) to open the full patrol report on CLRD.org.\n• Leaderboards — Stat numbers are 25% larger and easier to scan on a phone.\n• Trails — Your preferred Trails sort order is now remembered between visits.\n• Settings — Cleaned up the card order and added the new Members highlight options.\n\nGive them a look and Send Feedback! — KDG (v1.53.11)`,
  },
  {
    id: 17,
    date: '2026-12-24',
    content: `WINTER PATROLS IN INSIGHTS — PWV added Winter Patrol and Winter Maintenance Patrol this month, along with the Nordic trails. Insights now picks up those new patrol types on its own, and the Reports list, Trail Detail patrol history and Dashboard coverage drill-down have a new Type column so you can tell a Winter Patrol from a Trail Patrol at a glance.\n\nA few judgment calls went into how winter work is counted. Here's what I decided:\n\n❄️ HOW WINTER WORK COUNTS\n• Winter Patrol counts like a Trail Patrol — it adds to your patrol days and patrol hours.\n• Winter Maintenance Patrol counts like Trail Maintenance — it adds to your trail work days, and its hours go on the trail work side rather than patrol hours.\n• Total patrols still include every patrol type, maintenance included, just as they always have.\n• Insights only counts reports filed under PWV. If a winter patrol you filed doesn't show up, it may have been filed under another group, so let me know.\n• Winter Maintenance Patrol will show up automatically once CLRD adds it; nothing in the app guesses at it ahead of time.\n\nOne gap I know about: ski and snowshoe days aren't counted as Hike days or Stock days yet.\n\nIf any of these calls looks wrong to you, or your winter numbers don't match what you remember doing, please tap Send Feedback and tell me. These are easy to adjust, and your corrections are how I'll get them right. — KDG (v1.53.13)`,
  },
  {
    id: 18,
    date: '2026-12-31',
    content: `🎈 TAKE A BALLOON RIDE OVER LILY MOUNTAIN — Ever wondered what one of our trails looks like from a hot air balloon? Now you can find out without leaving your couch. Head to Trails → Lily Mountain and tap the new Balloon ride button (look for the little red balloon) to float along the trail in 3D.\n\n• The ride follows the same trail route you see on the Trails map, over real Google Maps imagery.\n• Adjust your height, or switch between the Follow, Basket and Overhead views.\n• Close the ride any time to drop right back to the trail detail.\n\nThis one's a pilot, so Lily Mountain is the only trail with a ride for now.\n\nSpecial thanks for this one — it came in as a "Pull request from Douglas' engineer son in South Carolina."\n\nGive it a spin and Send Feedback! — KDG (v1.54.0)`,
  },
]

export type BlogPref =
  | { mode: 'never' }
  | { mode: 'until-new'; lastSeenId: number }

const STORAGE_KEY = 'pwv_dev_blog_pref'

export function getBlogPref(): BlogPref | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    return JSON.parse(raw) as BlogPref
  } catch {
    return null
  }
}

export function setBlogPref(pref: BlogPref): void {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(pref)) } catch { /* ignore */ }
}

export function clearBlogPref(): void {
  try { localStorage.removeItem(STORAGE_KEY) } catch { /* ignore */ }
}

export function shouldShowBlog(): boolean {
  const latest = BLOG_ENTRIES[BLOG_ENTRIES.length - 1]
  const pref = getBlogPref()
  // First visit: don't surface the backlog. Seed a baseline so genuinely new
  // entries shipped after this visit still pop up next time.
  if (!pref) {
    setBlogPref({ mode: 'until-new', lastSeenId: latest.id })
    return false
  }
  if (pref.mode === 'never') return false
  return latest.id > pref.lastSeenId
}
