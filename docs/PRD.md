# Nearby: product requirements

**Status:** approved
**Last updated:** 1 January 2027
**Target:** finished by midday on 2 January 2027
**Design:** Stitch project "Nearby Local Service Finder" (locked)

This is the plan we build from. We finish one section, test it, review it, and only then start the next.

## 1. What we are building

A web app that finds real places near you when you describe what you need, even if you don't know what kind of place to look for.

> "My phone screen cracked" → phone repair shops near you, on a live map, with the reason they were chosen.

**The problem:** map apps work well when you know what to type. They are harder when you only know your problem.

**Who it is for:** anyone who needs a local service soon, especially in an area they don't know well.

**It works when** someone can open the app, set a location, describe a need, and reach a real place's details or directions without help.

## 2. Scope

**Included**
- Current location or a typed area
- Search by keyword, category or plain-language need
- Real places on a map and in a list, nearest first
- Place details, directions and call
- Clear messages when something goes wrong
- Laptop and phone layouts

**Not included**
- Sign-in, favourites, bookings, payments, chat, business accounts
- Ratings, reviews, prices, photos or "open now" badges, because our data source does not provide them reliably
- Results or suggestions on every letter typed, because the free services do not allow that much traffic

## 3. Screens

| Screen | Laptop | Phone |
|---|---|---|
| Home | Full-screen map. Search panel floats top left, location top right | Map on top, search panel in a sheet below |
| Change location | Panel under the location button | Sheet from the bottom (not drawn in Stitch) |
| Results | List floats on the left, red pointers on the map | Map on top, list in the sheet |
| Place details | Replaces the list; map moves closer and tilts | Replaces the sheet content |
| Problems | Card on the left, over the map | Same card in the sheet (not drawn in Stitch) |

### Style
| Use | Value |
|---|---|
| Main buttons, pointers, selected items | `#D92D20` |
| Selected pointer, button hover | `#A61B12` |
| Selected card background | `#FEE4E2` |
| Text and dark buttons | `#14213D` |
| Your location | `#2563EB` |
| Background / cards | `#F7F8FA` / `#FFFFFF` |
| Borders / strong borders | `#DDE1E9` / `#BBC6E4` |
| Loading shapes, subtle areas | `#EDF0FF` |
| Font | Figtree |

### Map movement
1. **Opening:** starts from far away with the search box in the center, then flies to the user's area while the search panel settles into place.
2. **Typing:** the heading and categories fade, and the map moves slightly closer.
3. **Search:** the map fits the results, and red pointers drop in, nearest first.
4. **Place selected:** the map glides closer and tilts, and the pointer grows and darkens.
5. **Location changed:** the map zooms out, flies across and zooms in.

Movement never blocks the user: any click or key press skips it. People who ask their device for less motion get instant changes instead.

## 4. How search works

1. **Understand the need.** Common words and the 8 categories use simple rules. Anything else goes to Gemini, which can only choose from our list of place types.
2. **Find places.** Ask OpenStreetMap for those types near the location.
3. **Clean up.** Remove duplicates, sort by distance, keep the nearest 30.
4. **Show them,** with one line saying why, and other types to try under "Not right?".

**Search area:** start at 2 km. With fewer than 5 places, widen to 5 km, then 10 km. Always show the distance actually used.

**Places without a name** are shown by type, for example "ATM", never with an invented name.

| Category | OpenStreetMap types |
|---|---|
| Pharmacy | pharmacy |
| Doctor | doctors, clinic |
| Groceries | supermarket, convenience, greengrocer |
| Restaurant | restaurant |
| Repair | phone, electronics, bicycle, motorcycle and car repair |
| Salon | hairdresser, beauty |
| ATM | atm |
| Petrol | fuel |

### What the real data looks like
Checked on 1 January 2027.

| Search | Indiranagar, 2 km | Indiranagar, 5 km | Adelaide, 2 km | Adelaide, 5 km |
|---|---|---|---|---|
| Pharmacy | 65 | 208 | 11 | 46 |
| Doctor | 78 | 247 | 19 | 68 |
| Restaurant | 264 | 785 | 268 | 460 |
| Petrol | 7 | 58 | 7 | 49 |
| Phone repair | 4 | 16 | 2 | 7 |
| Mobile phone shops | 25 | 57 | 8 | 12 |

- Phone repair is thin, so the design's "12 places within 2 km" will not happen for that search. The app widens the area and offers "Mobile phone shops" as the alternative.
- A few places are labelled wrongly in the source. One car workshop appeared under general repair, so phone repair must not use the general "repair" type on its own.
- Phone numbers and opening hours are often missing. We say so instead of hiding it.

## 5. Technology

| Part | Choice | Why |
|---|---|---|
| App and API | Next.js, TypeScript, Tailwind CSS | One project for pages and server |
| Map | MapLibre with OpenFreeMap | Free, no key, and supports flying and tilting |
| Places | OpenStreetMap through Overpass | Real data, no key |
| Typed areas | Nominatim | Free. Limit: 1 request a second, no autocomplete |
| Backup for places | Photon | Used when Overpass fails. Finds fewer places |
| Understanding needs | Gemini | Only for needs the rules don't cover |

- All outside services are called from our server, and answers are cached to respect their limits.
- No database. Location is kept in the user's browser and sent only to run a search.
- Keys live in `.env.local`, never in Git.
- "© OpenStreetMap contributors" stays visible on every map.

## 6. Build sections

Each section follows: **develop → automated checks → manual testing → code review → push**.

### Section 0: Project setup
- [x] Next.js project runs, passes its checks and is on GitHub

### Section 1: Map home screen
- [ ] Full-screen real map in the design's colors, with zoom and my-location buttons
- [ ] Home panel: heading, search box, 8 categories, 3 example needs
- [ ] Opening and typing movement
- [ ] Laptop and phone layouts

**Done when:** the app opens with the flight, the map can be dragged and zoomed smoothly, and it matches the design on both sizes. Search buttons do nothing yet.

### Section 2: Location
- [ ] Ask for the current location when the app opens
- [ ] Type an area, then choose from the matches
- [ ] Remember the last location
- [ ] "We can't see your location" card
- [ ] Map flies to the new area

**Done when:** both ways work, a refused permission leads to typing an area, and the location can be changed from every screen.

### Section 3: Search and results
- [ ] Categories and common words find the right places
- [ ] List and numbered red pointers that match each other
- [ ] Clicking a card highlights its pointer, and the other way round
- [ ] Close pointers group into one circle with a count
- [ ] Search area widens when there are few places
- [ ] Results refresh when the search or location changes
- [ ] Loading state

**Done when:** every category returns real places in two different cities, and old results never appear after a newer search.

### Section 4: Place details
- [ ] "View details" opens address, phone, hours and website
- [ ] Missing details are stated clearly
- [ ] "Get directions" opens Google Maps in a new tab; "Call" appears only with a phone number
- [ ] "Back to results" returns to the same list and position

**Done when:** it works for a place with full details and one with almost none.

### Section 5: Problem handling
- [ ] No results: suggest another type or location
- [ ] Source unavailable: use the backup, then recent saved results, then "Try again"
- [ ] Too many requests: wait and retry without losing the search

**Done when:** each problem has been forced on purpose and shows the right message.

### Section 6: Put it online
- [ ] Public link that opens without signing in
- [ ] Location, map and search work there, not only on the development computer
- [ ] Tested on a real phone

### Section 7: Need-based search
- [ ] Gemini turns a need into place types and a short reason
- [ ] "Not right?" alternatives
- [ ] Without Gemini, search still works using the rules

**Done when:** at least 16 of 20 test needs we did not plan for lead to a sensible type of place.

### Section 8: Final check
- [ ] Full run on laptop and phone, including keyboard use
- [ ] Full code review
- [ ] README with setup steps, limits and trade-offs

**If time runs short,** we cut in this order: tilt, grouped pointers, "Not right?" alternatives. Sections 1 to 6 are never cut.

## 7. Decisions to confirm

The design leaves these open. We use the suggested answer unless it is changed.

| # | Question | Suggested answer |
|---|---|---|
| 1 | The phone Results screen has no way to change location | Add the area name with "Change" above the list |
| 2 | On the phone Results screen the pointer label is cut off, and pointers sit under the zoom buttons | Keep labels and pointers inside the visible map |
| 3 | The pointer label says "View details" on Results but "Directions" on Place details | Keep both, because on Place details the details are already open |
| 4 | "Repair" is already selected on the phone Home screen | Nothing is selected until the user taps |
| 5 | Phone versions of the problem cards and location panel are not drawn | Reuse the laptop cards inside the phone sheet |

## 8. Risks

| Risk | What we do |
|---|---|
| Free services slow down or block a hosted server | Put it online in Section 6, before the extras. Cache, use the backup |
| Poor data in some areas | Widen the search, offer alternatives, be honest about gaps |
| Gemini picks the wrong type | It chooses only from our list, and the reason is always shown |
| The free services do not suit a large public product | Fine for a prototype. A bigger launch needs paid or self-hosted services |
