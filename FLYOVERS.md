# PWV balloon routes

TrailFlyover opens the Latlas viewer on demand. The parent sends only the worksite ID, display name, area, mapped miles and ordered longitude/latitude points to https://play.latlas.lol/pwv/routes/ using the pwv:flight message. The viewer accepts PWV Insights and loopback development origins. Google imagery and the fallback elevation tiles are served independently of DreamHost. Opening a ride or changing sections may start a billed Google Maps session on Latlas.

## Reviewing coverage

Run `node --experimental-strip-types scripts/test-flight-routes.mjs` with Node 22.18+ after a path refresh. Check the signed segment choices in src/lib/flightRoutes.ts against the map before publishing. Position in the source array can change when refreshing OSM. Negative numbers reverse the selected segment. The builder drops duplicate adjacent points and rejects joins over 45 metres. Branches can be flown separately. The mileage describes the displayed line, not necessarily the official trail length, an approach hike, or the patrol boundary.

The pilot's single Lily Mountain route is unchanged. For multi-segment records, the goal is a continuous preview. For example, Link, Blue Lake and Lost Lake omit distant same-name matches. Zimmerman and Medicine Bow use a split at the nearest mapped vertex to a PWV pin. Several winter and complex routes need local review, especially the endpoints for Greenridge, Laramie River Road, the Zimmerman routes, and the two separate Long Draw Road / Trap Park sections. These previews are not navigation guidance.

## Sources

Most paths reuse the existing trailPaths export. Supplementary geometry in src/data/flyoverPaths.json is for flights only and does not change the Leaflet map, pins, or patrol records. It covers missing routes plus Elkhorn Creek and Mount Margaret where source paths were fragmented or remote.

- [USDA Forest Service published trail centerlines](https://apps.fs.usda.gov/arcx/rest/services/EDW/EDW_TrailNFSPublish_01/MapServer/0) by OBJECTID at extraction. These identifiers can change on refresh.
- [© OpenStreetMap contributors, ODbL](https://www.openstreetmap.org/copyright) by way ID. Preserve attribution and the ODbL terms for derivative OSM data.
- Supplemental coordinates are WGS84 longitude, latitude, simplified at about 3 m and rounded to six decimals. Roads were ordered along the route and trimmed at intersections. The Laramie River Road preview uses the first approximately 20 miles from CO 14. Divide is a separate option on worksite 436.

Worksite | Source | Feature IDs
---|---|---
51 | USFS | 14674641
84 | USFS | 14685662, 14684494, 14685817
132 | USFS | 14677185, 14670688
198 | USFS | 14681802
267 | USFS | 14659807
270 | USFS | 14684004
306 | USFS | 14664300, 14659333, 14663860, 14660741, 14661318, 14663926, 14662962
309 | USFS | 14684749
324 | USFS | 14650593
330 | USFS | 14674255
333 | USFS | 14684240, 14657158, 14684310
336 | USFS | 14661037
342 | USFS | 14656963, 14664302
345 | USFS | 14613350, 14649314, 14644457, 14652006, 14685733, 14650823
351 | OSM | 149327270, 1411067261, 149327272, 17070808, 107364115
354 | OSM | 6175922
357 | OSM | 17068705
360 | OSM | 6173303, 50296512, 227073663, 6150392, 50305688, 50308322, 6171067, 6174370, 6158780, 6145092, 6168651, 6168650
363 | OSM | 6173303, 50296512, 227073663, 227073662, 387454416, 175105091, 6167263, 226321294, 226321293, 226320705, 6169410
436 | USFS | 14684370
divide | USFS | 14684922

## Mapped flights

ID | Trail | Section | Miles
---|---|---|---:
348 | Pawnee Buttes | Mapped route | 1.74
21 | Bulwark Ridge | Mapped route | 5.09
400 | Crosier Mountain (Garden Gate) | Mapped route | 4.44
403 | Crosier Mountain (Glen Haven) | Mapped route | 3.70
66 | Crosier Rainbow | Mapped route | 1.96
132 | Homestead Meadows | Mapped route | 5.50
165 | Lily Mountain | Mapped route | 1.90
171 | Lion Gulch | Mapped route | 3.34
249 | North Fork | Mapped route | 9.30
267 | Round Mountain | Mapped route | 4.28
300 | Twin Sisters | Mapped route | 3.23
433 | Greyrock & Greyrock Meadows | Greyrock | 3.08
433 | Greyrock & Greyrock Meadows | Greyrock Meadows | 3.47
126 | Hewlett Gulch | West loop | 6.48
126 | Hewlett Gulch | East loop | 6.17
195 | Lower Dadd Gulch | Mapped route | 3.41
406 | Mt. McConnel & Kreutzer | Mt. McConnel | 3.88
406 | Mt. McConnel & Kreutzer | Kreutzer Nature Trail | 1.90
318 | Young Gulch | Mapped route | 5.14
3 | Beaver Creek | Mapped route | 6.47
15 | Brackenbury | Mapped route | 2.07
18 | Browns Lake | Mapped route | 5.75
45 | Comanche Lake | Mapped route | 1.06
87 | Emmaline Lake | Mapped route | 5.24
93 | Fish Creek | Mapped route | 6.35
96 | Flowers | Mapped route | 18.04
135 | Hourglass | Mapped route | 4.84
177 | Little Beaver Creek | Mapped route | 5.79
216 | Mirror Lake | Mapped route | 4.39
240 | Mummy Pass | Mapped route | 5.15
276 | Signal Mountain | Mapped route | 5.87
285 | Stormy Peaks | Mapped route | 5.27
306 | Upper Dadd Gulch | Mapped route | 7.05
409 | Zimmerman (North) | Mapped route | 5.47
412 | Zimmerman (South) | Mapped route | 2.50
448 | Columbine Complex | Columbine | 2.34
448 | Columbine Complex | North Loop | 0.85
448 | Columbine Complex | Columbine Ridge | 0.95
448 | Columbine Complex | Ridge Loop | 0.46
51 | Creedmore Lakes | Mapped route | 0.87
84 | Elkhorn Creek | Mapped route | 3.93
445 | Frog Pond & East Dowdy Lake | Frog Pond | 2.60
445 | Frog Pond & East Dowdy Lake | East Dowdy Lake | 1.38
442 | Granite Ridge (West) | Mapped route | 3.57
153 | Killpecker | Mapped route | 4.10
439 | Lady Moon & Disappointment Falls | Lady Moon | 2.73
439 | Lady Moon & Disappointment Falls | Disappointment Falls | 2.73
436 | Mt. Margaret & Divide | Mount Margaret | 3.66
436 | Mt. Margaret & Divide | Divide | 0.58
252 | North Lone Pine | Mapped route | 4.54
6 | Big South | Mapped route | 10.38
9 | Blue Lake | Mapped route | 6.77
330 | Cameron Connection | Mapped route | 2.04
415 | Corral Creek & Upper Big South | Mapped route | 4.79
360 | Greenridge Road - Twin Lakes | Mapped route | 20.35
333 | Joe Wright | Mapped route | 1.24
351 | Lake Agnes | Mapped route | 2.56
363 | Laramie River Road | Mapped route | 19.97
354 | Long Draw Road - Trap Park | Long Draw Road | 2.88
354 | Long Draw Road - Trap Park | Trap Park | 2.92
336 | Long Draw Ski | Mapped route | 0.53
339 | Meadows | Mapped route | 3.95
357 | Michigan Ditch | Mapped route | 4.83
225 | Montgomery Pass | Mapped route | 1.83
243 | Neota Creek | Mapped route | 1.43
264 | Roaring Creek | Mapped route | 4.86
342 | Sawmill | Mapped route | 3.08
294 | Trap Park | Mapped route | 2.92
324 | Zimmerman Lake | Mapped route | 1.29
345 | Zimmerman Lake & Loop | Mapped route | 2.52
24 | Camp Lake | Mapped route | 5.98
418 | Camp Lake & Upper Camp Lake | Camp Lake | 5.98
418 | Camp Lake & Upper Camp Lake | Upper Camp Lake | 5.69
418 | Camp Lake & Upper Camp Lake | Camp Lake Loop | 2.18
27 | Camp Lake Loop | Mapped route | 2.18
168 | Link | Mapped route | 10.46
192 | Lost Lake | Mapped route | 0.99
198 | Lower Sandbar Lake | Mapped route | 0.26
201 | McIntyre | Mapped route | 9.41
204 | McIntyre Creek | Mapped route | 4.34
207 | McIntyre Lake | Mapped route | 1.73
421 | Medicine Bow (North) | Mapped route | 5.06
424 | Medicine Bow (South) | Mapped route | 9.93
427 | Rawah (North) | Mapped route | 8.86
430 | Rawah (South) | Mapped route | 4.31
270 | Sandbar Lakes | Mapped route | 1.26
273 | Shipman Park | Mapped route | 4.25
297 | Twin Crater Lakes | Mapped route | 1.35
303 | Upper Camp Lake | Mapped route | 0.90
309 | Upper Sandbar Lake | Mapped route | 0.78
312 | West Branch | Mapped route | 6.47
