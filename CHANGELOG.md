# Changelog

## 3.84

- **The TV shows that the microphone hears you.** While reciting to the remote's microphone, a meter at the top of the
  screen moves with the voice and says "the microphone hears you now"; in the short moment between two stretches of
  listening it turns amber and says "one moment". The last words the recogniser heard are written at the bottom.
- **Fewer words are lost.** A new stretch of listening now opens straight after the one before it instead of after a
  pause, the recogniser is asked not to close at the first breath, it is told which words to expect where the TV's
  recogniser supports that, and it is started again by itself if it goes quiet without saying so.
- **The letters that open a surah are understood.** Said by their names and held for six counts, they are followed
  whether the recogniser writes the names, the bare letters, several names as one word, or a held sound as a row of
  letters. They are never marked wrong, and if the recogniser cannot write them at all the recitation goes on from
  the word after them. A held sound written as a row of letters in any other word is read as that word too.

## 3.83

- **The slingshot aims with the phone on every phone.** The Lamma app on the phone (1.5) now reads the phone's own
  motion sensors and hands where it points to the game, so aiming by turning and lifting the phone no longer depends
  on the browser being allowed to read them. The direction is taken halfway between the phone's top edge and its
  back, which stays steady whether the phone lies nearly flat or stands nearly upright, and it does not use the
  compass, so it does not jitter near metal or speakers.

## 3.82

- **A new game: the slingshot.** One to six players stand in a bright field, seen from behind, and shoot stones at
  the birds crossing the sky. The phone is the sling: its own sensors say where it points (a ring in the player's
  colour shows the place on the TV), the band is pulled with a finger and let go, and the stone leaves the phone and
  flies on across the TV. A full pull lands on the ring; a weaker one is slower and falls short, and pulling to one
  side throws to the other. Pigeons are worth 1, sparrows 2 and the fast golden bird 5, with one more for three hits
  in a row. Everyone can warm up before the round, which lasts 60 to 180 seconds and ends with a ranking and each
  player's accuracy. A phone without motion sensors aims with a finger on a small picture of the TV.

## 3.81

- **The phone's screen: the remote, filling, pausing and quality.** (Phone app 1.4.)
  - *The TV's remote moves the picture.* A new tile on the home screen, "Move the phone's picture": the arrows choose
    among the nine places, OK steps through the sizes, Menu or Play/Pause switches filling, Back ends. It works while
    Lamma's home screen is in front; over other apps Android gives the remote's keys to that app.
  - *Filling the screen.* A phone held sideways can cover its whole box, so a 20:9 phone fills a 16:9 TV with no dark
    bars and loses a little of its two ends. An upright phone is never cut.
  - *Pause.* From the phone page or from the phone's notification: the TV keeps the last picture and gets neither new
    pictures nor sound until the phone goes on, and shows a pause mark meanwhile.
  - *Quality.* Light (960 pixels, 24 frames, 2 Mbit/s), balanced (1280, 30, 5), sharp (1920, 30, 10) and smooth
    (1280, 60, 8). It is kept on the phone and can be changed while showing. The phone no longer sends more frames a
    second than the chosen quality, also on a 120 Hz screen.

## 3.80

- **The phone's screen on TVs that refused the picture.** Some TVs' own H.264 decoder takes nothing taller than 1088
  lines, and an upright phone was sent 1280 high, so the TV said it could not show the picture. The phone app (1.3)
  now sends an upright screen no taller than 1088 (a TV shows 1080 lines at most, so nothing is lost), and the TV
  tries each of its decoders in turn, its own chip's first and plain software last, also when one gives up in the
  middle. If none works, the phone page shows which decoders were tried and how each failed.

## 3.79

- **The app no longer closes at once on a TV that has not allowed it to show over other apps.** A fresh install, or a
  new TV, starts without that permission, and Lamma used to stop the moment it was opened. Now the home screen opens,
  says which permission is missing and opens the TV's setting for it where the TV has one (otherwise it shows the ADB
  command). The drawing layer appears by itself within two seconds of the permission being given, with no restart.

## 3.78

- **The phone's screen on the TV.** The Lamma app on an Android phone (1.2) sends everything on its screen to the TV,
  with the sound the phone plays (Android 10 and later). On the phone page, under the remote: one button to start and
  stop, the size as a share of the TV screen (15 to 100 percent, with five quick sizes), and nine places: the four
  corners, the middle of each side and the centre. The choice is kept. The picture turns with the phone, keeps its
  shape, and lies under the drawing layer, so it can be drawn on. Video is H.264 from the phone's own encoder at up
  to 1280 pixels and 30 frames a second; when the Wi-Fi falls behind, waiting frames are dropped so the picture stays
  current. Apps that protect their picture show black. One phone at a time.

## 3.77

- **A second reciter: Mishary Rashid Alafasy.** Choose him on the phone (Recitation) or with the remote, on the tile
  "Reciter" beside listen, recite and test. The choice is kept, and the surahs read from the home screen follow it.

## 3.76

The memoriser's journey.

- **The next stretch opens by itself.** After the result of a stretch (ayahs 1 to 20, say) the TV shows which one comes
  next and opens it eight seconds later, for the same work: listening, reciting to the microphone or being tested.
  OK on the remote opens it at once, Back leaves. When listening, "next" at the last ayah and the automatic mode carry
  on into it too. A hand-picked stretch goes on with as many ayahs. The microphone of the remote or the phone listens again.
- **The last word of a page is seen.** While reciting to the microphone, a finished page stays for two seconds before
  the next one replaces it, and the last word of the stretch stays for two seconds before the result.
- **Back on the remote goes one step**: from the recitation to the choice of what to do, then to the stretches of the
  surah, then to the list of surahs, then home, with the tile that was chosen in focus.

## 3.75

- **Flight simulator: a greeting on the radio.** When a real aircraft comes within 15 km in the air, the crew calls it
  by its flight number, says where it is seen (left or right, above or below, how far) and wishes it a good flight,
  and it answers. Once for each aircraft, and never over the landing calls or the captain's announcements.

## 3.74

Flight simulator: the landing on the radio, and a remote that steers gently.

- **Twelve recorded radio calls for the landing** (Arabic): the pilot reports on final, the tower clears the landing and
  the pilot reads it back; "reduce speed" when fifteen knots too fast inside three miles; the go-around exchange when
  the approach is not settled close in, and "we will continue" if the plane keeps coming down; after touchdown, the
  runway exit, the read-back and the stand. One call at a time with at least a second and a half between, each once
  in an approach; a go-around or a new start begins again. The engines and wind drop by half under a call, and the
  captain's announcement gives way to the radio. The words also show in the radio box.
- **The remote steers in small steps that stay**: a short press banks about three degrees or moves the nose under a
  degree, and the plane holds it, as a trimmed aircraft does; holding the button moves faster; pressing back the other
  way stops at level. The level button centres everything. On the runway the arrows still steer directly.

## 3.73

Flight simulator: the airliner now descends the way an aircraft does.

- **The wing's angle to the air**: to carry the same weight more slowly the wing must meet the air more steeply, so a
  plane held level as it slows now sinks, gently at first and faster the slower it gets. On the approach the power
  sets the rate of descent and a little nose-up holds it off, as in a real cockpit.
- **A gentler nose**: the airliner pitches at about a third of the old rate, goes down at most 12 degrees (up 20), and
  the stick is soft near the middle; the flight path follows the nose a moment late. A third of the stick forward is
  a steady 5 m/s descent, where full forward used to be a plunge of over 30.
- **Energy balances**: descending gives back all the speed that height holds, and climbing costs all of it.
- **Ground effect** cushions the last few metres, and a stalled wing flies again only with a little speed in hand.
- The fast jet keeps its own quick handling.

## 3.72

Flight simulator: a calmer screen, and a phone list that fits.

- **A simple screen, now the default**: the heading tape gives way to one small heading; the wheels-and-flaps panel
  shows only near the ground or when they change; the wind shows only when it matters for the landing; other aircraft
  are named only when near; light turbulence, the engine levers and the picture's credit line no longer take room.
  The full screen is one choice away in the list ("Screen: full").
- **The phone's list of places and missions** scrolls and keeps every name whole, with the way back fixed on top.

## 3.71

Flight simulator: watch it again, and sunlight on the water.

- **Replay**: the last twenty-five seconds are kept and can be watched again, filmed from beside the flight path with a
  long lens, from a new place every six seconds. After a crash the flight that ended in it can still be replayed.
  From the list, the phone's 🎬 button, or by voice. The flight carries on from where it was when the replay ends.
- **Sun glint on water** (light engine): the Dead Sea and the Gulf of Aqaba glitter along the path toward the sun,
  golden near sunset, dimmed by cloud and haze, and dark at night.

## 3.70

Flight simulator: a second aircraft, aerobatics and a landing to study.

- **A fast jet** beside the airliner (twin engines, twin canted fins, burner flames at full power), built by
  `tools/make_fighter.py`; no markings of any air force. It is faster, rolls and pitches harder and climbs higher.
  Switch from the list, the phone, or by voice.
- **Aerobatics**: a roll and a loop, flown with real limits (enough speed, and enough height for the loop).
- **Abdoun Bridge challenge**: fly under the deck for points; touching the bridge wrecks the plane.
- **A ninth mission, "The air show"**: two rolls, a loop and a pass under the bridge, in the jet.
- **A landing camera** from beside the approach, a **landing mark out of ten**, and a **short-runway** variant of the
  hard landing: touch down early and stop within 1,100 m.
- **The pilot's hands** in a small window: the stick leans and the engine levers move as they are moved. Can be turned off.
- **Fourteen more recorded voices**: ten landmarks, and the calls for traffic, climb, descend and birds.

## 3.69

Flight simulator: the air itself. The science behind each is written up in `docs/flight-science-ar.md`.

- **Rough air by its causes**: wind tumbling over the ground, warm air rising off sun-heated land, the churning inside
  cloud (worst in a storm) and the shear between winds high up. It lifts, drops and now rolls the plane, and is named
  on the screen as light, moderate or rough.
- **Weather to choose**: the real report, clear, heavy cloud, rain, fog, dust or a thunderstorm, from the list or by voice.
- **Rain and cloud**: rain streaks past faster the faster the plane flies; inside a cloud layer there is nothing to see;
  lightning and thunder in a storm. **A wet runway** halves the brakes' grip and, above about 225 km/h, lets the tyres
  ride up on the water. **Ice** gathers on the wings in cloud or rain between 0 and -20 degrees and raises the stall speed.
- **The sun** stands where it really is over Amman, reddens near the horizon and dims behind cloud and haze.
- **Birds**: flocks low over the land by day; flying through one costs engine power for a while.
- **Other aircraft too near** bring a call of "traffic", and "climb" or "descend" when one is very near and level.
- **The radio**: the tower clears the plane to take off and to land with the real wind and runway, hands it to approach,
  reads the weather, and welcomes it after landing.
- **An eighth mission, "Against the clock"**: off Marka's runway and down on Queen Alia's, with the record kept.
- Landmarks without a recorded commentary now have a name ready for one.

## 3.68

Flight simulator: more of Jordan's landmarks, and a mission to see them.

- **Eight more landmarks as models** (light engine), built by `tools/make_landmarks.py` from OpenStreetMap outlines:
  Amman's Roman theatre; the Citadel's Temple of Hercules and domed Umayyad hall; Abdoun Bridge with its three masts,
  now at its true place; Jerash's oval plaza, colonnaded street, Hadrian's arch and temples; the Treasury at Petra;
  Shobak Castle; Aqaba's fort with the flag of the Great Arab Revolt on its 130 m pole; and Qasr Kharana in the desert.
- **Four more places** to fly to: Jerash, Shobak, Qasr Kharana and Aqaba's fort.
- **A seventh mission, "The landmarks"**: fly low over twelve landmarks, in any order. What has been seen is kept
  from one flight to the next; four earn a star, eight two, all twelve three.

## 3.67

Flight simulator: Jordan's landmarks.

- **Landmarks stand in the land** (light engine): the great flagpole in Amman, 126 m tall, with Jordan's flag rippling
  the way the wind blows; King Abdullah I Mosque with its blue dome and two minarets; Ajloun Castle and Karak Castle on
  their hills; and the Monastery at Petra. Outlines and places from OpenStreetMap.
- **Three more places** to fly to: the flagpole, Ajloun Castle, and Petra's Monastery.
- **The city at night follows its streets**: lamps along Amman's real main roads, lit windows scattered up the towers,
  and a red lamp on each tower's top, in place of lights sprinkled at random.
- **A landmark's card**: its name appears for a few seconds as the plane arrives, with a picture where the app
  carries one. The pictures are not part of this repository or its releases.

## 3.66

Flight simulator: the plane comes alive.

- **Its parts move.** The flaps slide back and down in two steps, the ailerons answer the stick left and right, the
  elevators and the rudder answer too, the engines' fans turn with the power, and the wheels turn on the runway.
- **After a landing** the spoilers rise from the top of the wings and the engines' cowl sleeves slide back to
  reverse the thrust, then close again as the plane slows.
- **Tyre smoke** where the wheels meet the runway.
- **An autopilot.** It holds the height and heading it is switched on at, or flies toward a mission's target and
  lets go 24 km from the airport; the engine stays the pilot's. A robot button on the phone, the A key, the remote's
  list, or say "autopilot". A firm hand on the stick switches it off.

## 3.65

Flight simulator: twelve more recorded voices, for the rest of Jordan.

- The captain announces the approach to **Marka** and to **Aqaba** and the landing at each, as at Queen Alia.
- **Round Jordan** opens with its own briefing, introduces the legs to Aqaba and home, and ends with its own "well done".
- Four landmarks on the way south are pointed out from any height: **Karak**, **Petra**, **Wadi Rum** and the **Red Sea**
  at Aqaba.

## 3.64

Flight simulator: Jordan's other airports.

- **Marka** (Amman's city airport, runway 06/24, 3,275 m) and **Aqaba** (King Hussein airport, runway 01/19, 3,004 m)
  are in the game at their real places, each with its runway drawn, numbered and lit like Queen Alia's, and each a
  place to take off from in the lists. The approach aid, the map and the landing score follow whichever airport is nearest.
- **A sixth mission, "Round Jordan"**: Queen Alia to Marka, Marka to Aqaba, Aqaba back to Queen Alia, with a landing
  at each and stars for the three landings together. A wreck restarts the leg being flown, not the whole tour.
- Spoken commands know "Marka", "Aqaba" and "Jordan".

## 3.63

- Flight simulator, on the phone: the list of places and missions had grown past the screen, with its last entries and
  the way back cut off. It is now a grid of three columns that always fits, with "back" across the top and the
  missions in their own colour.

## 3.62

Flight simulator: twenty more recorded voices.

- **The captain** welcomes the cabin when the flight opens, speaks once the plane has climbed away, points out the
  Abdali towers and Abdoun Bridge, warns of rough air, remarks on the city's lights at night, explains a go-around,
  and says a word after a soft or a hard landing and once the plane has stopped on the runway.
- **Missions** open with their own briefing (the licence, the tour, the crosswind and the fog) and end with "well done".
- **The cockpit's warnings are recorded too**: too slow, terrain, wheels still up near the runway, too fast for the
  flaps or wheels, and "rotate" at take-off speed.

## 3.61

- Flight simulator: in the **engine-out emergency** the captain's announcement of the failure plays as the mission
  begins, and the usual approach announcement stays silent during it.

## 3.60

- Flight simulator: **the microphone is off until asked.** It no longer listens all the time. Press the remote's
  microphone button, or choose "speak a command" in the list, and it listens for one phrase and stops.

## 3.59

Flight simulator: take-off and landing by an airliner's real figures.

- **The take-off run is real.** The engines push about 2.2 m/s², so from standing to flying speed takes some 30 seconds
  and over a kilometre of runway. The nose will not lift below the rotation speed, a fifth above the stall: about
  268 km/h clean, 233 with one step of flap. A line under the speed shows that speed, and a voice calls "rotate".
- **In the air** the plane gains and loses speed at an airliner's pace, wheels and flaps hold it back by realistic
  amounts, and the wheel brakes and idle power stop it in several hundred metres, not a few lengths.
- **The landing is judged by real limits.** Under 1.5 m/s down is soft, under 3 good, under 4.5 firm, under 6 hard.
  The approach's target speed (1.3 times the stall, about 215 km/h with full flap) is shown while coming in.
- **A wrong landing wrecks the plane**, which burns where it fell, with the reason on the screen: down harder than
  6 m/s, a wing low, nose first, far too fast for the tyres, wheels up at speed, or rough ground at speed.
- **The plane's own lights at night**: red and green at the wing tips, white at the tail, a red flash on top, white
  flashes, and landing lights that throw a pool of light on the ground ahead while the wheels are down.
- **Always day, always night, or the real clock**: a choice in the remote's list, or say "day" or "night".

## 3.58

Flight simulator:

- **Five missions**, in the remote's list and the phone's list of places, each scored with one to three stars that are kept:
  - *Pilot licence*: five lessons in a row (take-off, a turn to a heading, holding a height, the approach, the landing).
  - *Tour of Amman*: six rings in the air around the city, against the clock.
  - *Dead Sea run*: take off, go below the level of the sea over the Dead Sea, and come home to land.
  - *Hard landing*: a strong wind from the side, then fog, then night, a different one each try.
  - *Emergency*: an engine has failed far from the runway; 22% power at most.
  A panel at the top states the task, with an arrow, the distance and the height of the next target, which is also marked
  on the map; a ring to fly through is drawn in the sky.
- **Spoken commands.** While flying, the TV listens and a short phrase works a control: wheels, flaps, brakes, camera,
  cockpit, map, level, more or less engine, a place by name, or a mission. A switch in the remote's list turns it off.
  Nothing is recorded or kept.

## 3.57

Flight simulator:

- **Night and day follow Amman's real clock.** When the sun is down over Amman the picture dims to moonlight, warm at
  dusk and dawn, and the lights come out: stars, the lamps of Amman, Zarqa and Madaba, and the runway's lights, larger
  and brighter. The full engine sets its sun to the real hour too. (A computer's start panel can still ask for another hour.)
- **Two more announcements from the captain**, each played once per visit: over the old city and the Citadel, and over
  the Dead Sea.
- **The engine from the TV remote.** The remote's list opens on "more engine" and "less engine", ten per cent a press,
  with the list staying open; take-off and landing at Queen Alia are next in the list, above everything else.
- **A faster plane**: top speed up from about 1,040 to about 1,440 km/h. The engines now push only so hard, so the
  take-off run takes about nine seconds instead of two.
- Rolling along sloping ground no longer bounces the plane into the air and scores a landing.

## 3.56

Flight simulator, on the pictured ground (the light engine):

- **Queen Alia's two runways are drawn, not photographed.** Each lies exactly where the real one is, with a dark
  surface and every painted mark as sharp at the wheels as from the air: the threshold's piano keys, the number and
  letter at each end (08L, 26R, 08R, 26L), the centre line, the aiming point, the touchdown marks, the side stripes,
  yellow arrows on the paved ends and tyre marks where planes land.
- **Runway lights.** White edge lights turning amber toward the ends, centre-line lights, green and red rows at the
  thresholds, 900 m of approach lights with a crossbar, and four lights beside each touchdown point that turn from
  white to red as the plane sinks below the right path.
- **The airport's buildings** stand up as blocks: the terminal, the control tower, the hangars and the fuel tanks.

## 3.55

- Flight simulator: **Amman's towers stand up.** About forty of the city's tall buildings (30 m and over: the Abdali
  towers, Jordan Gate, the big hotels and more) are raised from the ground as solid blocks of their real outline and
  height, banded floor by floor, on TVs and computers that show the pictured ground without Google's 3D city. Outlines
  and heights come from OpenStreetMap, built into the app by `tools/make_towers.py`, so they need no key.

## 3.54

Flight simulator:

- **A moving map.** A round map of real streets and place names with the plane at its centre, always nose up, so what
  is ahead on the map is ahead of the plane. The rim carries north, east, south and west, a label reads the heading in
  degrees and words, a dashed line shows where the wind is really taking the plane, and the runway, the places of the
  list and other aircraft are marked. Small, large or hidden: a map button on the phone, the M key, or the remote's list.
  In the cockpit it sits in the panel where the compass was.
- **The cockpit's windows** are now two front panes meeting at an angle on a centre post, with a smaller window at each
  side, as on a real airliner.

## 3.53

Flight simulator:

- **Four cameras**, changed with a camera button on the phone, the C key, or the remote's list: behind the plane, in
  the cockpit, from a window seat over the wing, and flying alongside.
- **The cockpit.** The view from the pilot's seat, where the world tilts with the plane, behind slim window posts and
  a dark shield with a row of lit square buttons that show the wheels, flaps, brakes and warnings. Below it a panel of
  round dials: speed, a large attitude ball, a turning compass card, height, climb and engine.
- **A faster plane.** Top speed is up from about 850 to about 1,040 km/h and it gathers speed more quickly.

## 3.52

Flight simulator: take-off and landing look more like a full simulator.

- **A close camera near the ground.** On the runway and in the last few hundred metres the camera comes in close and
  high behind the plane, with the runway stretching ahead over its back, and eases out again as the plane climbs.
- **The plane's shadow** lies on the ground when it is low, and meets the wheels as it lands (light engine).
- **A sharper runway.** On and just above the ground the satellite pictures are four times finer, so the runway's
  numbers and stripes are crisp (light engine).

## 3.51

- Flight simulator: a second announcement from the captain, **before take-off**. It plays once when the plane is on
  the runway and the engines come up.

## 3.50

- Flight simulator: **the captain's announcement.** As the plane lines up with the runway and comes down toward it,
  a recorded announcement to the cabin plays, once for each approach, with the engines turned down under it. The mute
  button silences it, and it stops when another place is chosen.

## 3.49

Flight simulator: **the real sky**, from three free services the TV asks while a flight is on.

- **The airport's real weather.** Queen Alia's current report gives the wind, the gusts and how far one can see. The
  wind carries the plane over the land, so a landing in a crosswind has to be flown; gusts and rough air near the
  ground nudge it. Dust, fog and rain turn the air their own colour and shorten the view. An arrow on the screen shows
  the wind as the pilot meets it.
- **The aircraft really in the air.** Flights over Jordan are marked where they are, with their flight number, height
  and distance, and move on between reports. In the light engine each is drawn as an airliner as well.
- **Winds higher up and cloud.** The wind changes with height from measured levels, and a layer of cloud sits at the
  height the airport reports, as full as the sky really is.
- With no internet the air is calm and clear, as before.

## 3.48

Flight simulator, from a review of the computer version:

- **Terrain warning.** The land under the plane is read about every forty metres flown when low, and the land five
  seconds ahead as well; "Terrain! Pull up" is shown and spoken when the plane is heading into it. An impact far too
  hard to walk away from now ends the flight and starts it again at the same place.
- **Height above the ground** under the altitude when low, the climb or sink as a number, and the last metres of a
  landing called out: 100, 50, 30, 20, 10.
- **A landing score out of 100** on the runway: how gently, how near the centre line and the touchdown point, and how
  straight. The best is kept.
- The flying is worked out in fixed steps, so a slow TV and a fast computer fly the same plane. Flaps above 330 km/h
  or wheels above 500 km/h give a warning and extra drag.
- On a computer the instruments are as sharp as the screen and move every frame, edges are smoothed at full
  quality, the 3D city uses half the memory, and the time of day can be chosen. A game controller flies the plane.
- The camera's shake is smooth instead of jittery. If the 3D city is too slow it is first drawn more coarsely, and
  given up only if that is not enough. Map keys are no longer read from the page's address.

## 3.47

- Flight simulator: **a new airliner.** A properly shaped narrow-body jet: a drooped nose and an up-swept tail, wings
  with a real aerofoil section, up-turned wing tips and flap fairings, engines with a bright lip, a fan and a
  spinner, rows of cabin windows, doors and wrap-round cockpit glass. It is painted in the colours of Jordan's
  national airline: a charcoal body, a gold line and a red line along it, and a charcoal fin with a gold and a red
  band. It carries no airline's name or emblem.

## 3.46

- **Memorising the Quran with the remote.** A tile on the home screen's remote row opens a surah, then a stretch of
  its ayahs, then one of three ways: listen and learn, test yourself, or recite to the remote's microphone.
- Reciting uses the TV's own speech recogniser, which on a TV listens through the remote's microphone. What it hears
  goes to the same follower the phone's words go to, so the levels of leniency and the repeat-the-ayah rules are the
  same. Where a TV has no speech recogniser the screen says so, and the keys still reveal or accept each word.
- The app now asks for the microphone permission, the first time reciting to the remote is chosen.

## 3.45

- **The flight simulator on a computer.** Open `http://<the TV's address>:8765/fly/tv.html` in a computer's browser on
  the same Wi-Fi: the picture is drawn by the computer at the screen's full sharpness, with Google's 3D buildings when
  a map key is entered there. The phone still flies it, by way of the TV, when "show the flight on a computer" is
  ticked on the phone; the keyboard flies it too.
- On the TV the light engine's picture is sharper: 540 lines by default and 720 on "high", up from 360 and 480.

## 3.44

- New: **play with the remote**, with no phone. A row on the TV's home screen starts flying over Amman, the snake,
  the Arabic letters, the English letters, the numbers, and rock-paper-scissors against the TV. The remote joins the
  game as a player, and a line at the bottom of the screen says what the keys do.
- In the flight simulator the arrows steer, the volume keys are the throttle, and OK opens a list with auto-level,
  wheels, flaps, brakes, the places and leaving.
- In the letters game the TV reads each card aloud when it has a voice for the language.

## 3.43

- Flight simulator: a **light engine** for TVs with an old graphics chip (OpenGL ES 2.0, such as the Mali-450 in the
  Mi Box), where CesiumJS cannot run. It is a small renderer written for those chips: satellite pictures draped over
  real terrain heights, the same airliner, sky and haze, the approach lines, and all the instruments, sound and
  physics as before. It has no 3D buildings and needs no map key.
- The TV chooses the engine by itself: the full one where the chip can run it, the light one otherwise, and the light
  one whenever the full one fails to start. The phone can force either.

## 3.42

- Flight simulator: the page checks that the web view can start the 3D library's background workers, and if it cannot
  load them from the app's files it fetches the page again through the app's own web server. The diagnostic line now
  also shows the web view's version, the workers, the plane and the time one frame takes.

## 3.41

- Flight simulator: on an older graphics chip the photographed 3D city is loaded more coarsely and with less memory,
  and if the TV still cannot keep up it goes back to satellite pictures by itself and says so.

## 3.40

- Flight simulator: a TV with an older graphics chip gets a plainer picture it can draw: a flat blue sky, no haze and
  no sun lighting. For the first minute a small line on the TV says what the picture is being drawn with and why a map
  key was refused.

## 3.39

- Flight simulator: on a TV whose web view refuses the newer kind of 3D, the simulator now asks for the older kind
  before giving up. If neither works, the TV and the phone say exactly what the web view can and cannot draw, in place
  of the library's English error box.

## 3.38

- Flying over Amman now has **sound**: the engines rise and fall with the throttle, the wind grows with speed, a horn
  warns of a stall, the wheel motors whirr, and the tyres thump and chirp on touchdown. It is all made on the TV from
  noise and tones, with a mute button on the phone.
- **A real runway.** Take-off starts lined up on Queen Alia's runway 08L, and a new "landing" place puts the plane
  nine kilometres out on the approach. Coming in, the TV shows four approach lights (two white and two red is the
  right height), which side the runway is, how far it is, and a green line down the three-degree path.
- **Wheels, flaps and brakes** on the phone. Wheels and flaps slow the plane, flaps let it fly slower, the brakes stop
  it on the runway and slow it in the air. The wheels fold into the body, and cannot be raised on the ground.
- Every landing is judged: soft, good, firm or hard, on or off the runway. Landing with the wheels up scrapes to a
  stop. The camera shakes and the phone buzzes on touchdown.

## 3.37

- New: **flying over Amman**, a 3D flight simulator. The TV draws an airliner over the real city with a camera that
  follows behind it, and shows the speed, the height above the sea, the compass and an artificial horizon. The phone is
  the cockpit, held sideways: a stick or the phone's own tilt, a throttle, auto-level, and a list of places to jump to:
  Queen Alia airport, the Abdali towers, Abdoun Bridge, the Citadel and the Dead Sea.
- With a Google Map Tiles key (entered on the phone, kept on the TV) the city is Google's photographed 3D buildings.
  With a Cesium ion token it is Cesium's copy of them. With neither it is satellite pictures on real terrain, and with
  no internet a simple map that ships with the app, so the flight always starts.
- The plane banks into turns, loses height in a steep bank, stalls when it is too slow, and can land and take off
  again. A hard landing is only announced.
- The simulator needs a TV that can draw 3D in its system web view. The app is about 5 MB larger for it.

## 3.36

- News studio: the TV now shows **the person only, and their whole body**. Anything else the cut-out used to let
  through (a lamp, a chair, a patch of wall) is dropped, the picture is cut to the presenter's own outline from head to
  feet, and they stand on the floor above the ticker with a soft shadow instead of being hidden behind it. The name
  caption sits beside the presenter, never over them.
- The presenter is sharper, because the whole picture sent to the TV is now the person.
- The phone says when part of the body is outside the camera's view, and when nobody is in front of it.

## 3.35

- New: **news studio**. The phone's camera films the presenter, the phone cuts the person out of the room, and the TV
  puts them in front of a moving backdrop: a newsroom, or summer, winter, spring or autumn weather with sun haze, rain
  and lightning, petals or falling leaves. The TV adds a channel badge with a live dot and the clock, the presenter's
  name and title, a news ticker with your own lines (or a red "breaking" one), and three forecast cards with Amman's
  real weather. Backdrop, texts, the presenter's side and size all change from the phone while on air.
- The cut-out runs on the phone itself with files that ship inside the app; no picture leaves the home network. There
  is a green-screen mode and a mode without cut-out for phones that are too slow.

## 3.34

- New for children of four and five: **letters and numbers**. The 28 Arabic letters, the 26 English letters and the
  numbers one to ten, each as a big card on the TV with a word and a picture. "Learn" turns the cards and the phone
  says the letter and its word; "play" shows a picture and asks which letter the word starts with, or how many things
  there are, with three big choices and no clock. A wrong choice only goes dim. The pictures are emoji.
- Lamma for the phone 1.1 reads the letters aloud with the phone's own voice.

## 3.33

- New game: **rock, paper, scissors** for one to six players. Everyone chooses in secret on their phone, the TV chants
  and then shows all hands at once. A hand earns a point for every hand it beats; a lone player plays the TV. Three,
  five or seven rounds, and the winner goes on the family board.

## 3.32

- A recording of the TV screen stays downloadable after the app is restarted or updated.

## 3.31

- The home screen shows the weather for the chosen city (Amman by default): how it is now and today's high and low,
  from Open-Meteo, renewed every half hour.

## 3.30

- New: **Lamma for the phone**, a second small app (`lamma-phone.apk`). It finds the TV on the Wi-Fi by itself and shows
  the control page as an app. The microphone, the camera and reciting to the microphone work in it without the
  browser's secure link; speech is recognised by the phone's own recogniser.
- New tab on the phone page: **Remote**. Arrows, OK, Back, Home, a long press and the volume. The keys work on
  Lamma's own screens; with the "Lamma remote" accessibility service switched on, Back and Home work in every app, and
  the arrows too on Android 13 and later.
- New: **record the TV screen** from the phone, up to three minutes, then download the video. Android asks on the TV
  before each recording. No sound is recorded.

## 3.29

- The home screen and the phone page now say which version is running on the TV, so an update that did not go in is
  easy to spot. YouTube leads the apps under any of its package names.

## 3.28

- The apps on the home screen can be arranged: hold the middle button of the remote on an app to make it the first,
  move it a step earlier or later, or hide it. YouTube leads the row until the family arranges it.

## 3.27

- Reciting to the microphone is easier to live with:
  - Starting the ayah again is followed however long the ayah is, after a mistake or without one, and so is saying
    only the missed word. A word misheard while going over what was already said is not judged.
  - Letters that sound alike (the heavy letters and their light twins) are taken as the recogniser's slip.
  - A choice on the phone, **how easy the listening is**: exact, usual or easy. The easy level forgives one letter in a
    long word and writes a word after three tries, still counted as a mistake.
  - A mistake no longer makes a sound on the TV: the screen turns red and the phone buzzes.

## 3.26

- The home screen can have a **background picture**: four that come with the app (a mosque at dusk, a geometric
  pattern, a desert night and misty mountains) or a photo sent from the phone. A dark veil keeps the text readable.
- Fixed the clock in Jordan and Syria: old TV boxes still take an hour off in winter, as before 2022. Lamma now keeps
  both at three hours ahead of UTC all year, for its clock, the prayer times, the family reminders and the day's
  portion. A setting on the phone page moves the clock an hour either way for any other wrong box.

## 3.25

- Prayer times now match the printed timetable of Amman to the minute: a time is rounded up to the next minute, and
  Maghrib in the Jordanian cities is 6 minutes after sunset.

## 3.24

- Fixed: on a TV set to Arabic the recitation was never found (HTTP 404), because the file number in its address was
  written in Arabic digits. This silenced the surahs of the home screen and the memoriser's journey alike.
- Fixed: the home screen showed through a surah or adhkar page after its first moment, which made it hard to read.
- A surah no longer runs on to the next ayah when an ayah could not be played; it stays and says why.

## 3.23

- New: a **home screen for the TV**. Opening Lamma now shows the clock, the Gregorian and Hijri dates, the next
  prayer with a countdown and the five prayer times of the day, and rows of large tiles for the remote:
  - **The Holy Quran**: al-Kahf (marked on Fridays), al-Baqara, Ya-Sin, al-Mulk, al-Waqi'a, ar-Rahman and a list of all
    114 surahs. A surah is read ayah by ayah in mushaf script with Al-Husary's recitation.
  - **Adhkar and ruqyah**: the morning and evening adhkar with their counts, the ruqyah verses and ayat al-Kursi.
    Passages of the Quran inside the adhkar are taken from the Tanzil text, never typed.
  - **TV apps**: the other apps of the box, so the screen can stand in for its launcher.
- The home screen can open by itself when the TV starts (a setting on the phone page), and it can be made the home
  screen of the box with one ADB command.
- The call to prayer can be sounded when a prayer time starts. The TV saves the recording the first time it is
  online; the phone page has buttons to try it and to stop it.

## 3.22

- The memoriser's journey has moved out of the games into its own **Quran** tab on the phone page, and the Quran
  quiz is no longer listed among the games quiz modes; it starts only from the memoriser's journey.

## 3.21

- The memoriser's journey: the Quran quiz is now titled "Memorisation quiz" ("مسابقة الحفظ" in Arabic), because the
  old Arabic title could be read the wrong way.

## 3.20

- The memoriser's journey: **recite to the microphone**. The TV shows only the ayah numbers and a line for each word.
  The phone listens, and every word is written the moment it is recited right.
  - A wrong or forgotten word writes nothing: the TV turns red and waits until the right word is said. Words that
    needed a second try stay in another colour, and the part goes into the revision plan with its mistakes.
  - Going back a few words for a run-up, putting a word right in the same breath, and the opening "أعوذ بالله" and
    basmala are not mistakes.
  - Two buttons for a grown-up: "Show the word" (a mistake) and "It was right", for when the microphone misheard.
  - It uses the speech recognition of the phone's browser (Chrome or Safari, Arabic) on the secure link, so the
    phone needs the internet and the speech goes to Google or Apple. It follows words, not vowel marks or tajweed.
    The Tanzil "simple clean" text is included to know how each word of the mushaf is written when it is heard.

## 3.19

- The memoriser's journey: the recitation is now saved first and then played, which works on TV boxes whose player
  cannot stream it; an ayah heard once plays again without the internet. When it still cannot be played, the TV and
  the phone say why. A new option plays the recitation from the phone instead of the TV.

## 3.18

- The memoriser's journey: a **Quran challenge**. The TV asks "which ayah comes next?" and "how does this ayah go
  on?" from one surah or from all the memorised juz, and up to six players answer on their phones. Every choice,
  right or wrong, is real Quran text taken from other ayahs.

## 3.17

- New: **The memoriser's journey**, for learning the Quran by heart.
  - Listen and repeat: one ayah on the TV in mushaf script with Al-Husary's recitation, and its words hide step by
    step until only the first is left.
  - Recite from memory: the text is hidden on the TV while a grown-up follows it on the phone and marks each ayah.
  - Today's portion: mark the juz already memorised and every part comes back for revision after 1, 3, 7, 14, 30 and
    60 days; a part with mistakes comes back the next day. A streak counts the days in a row.
  - The whole Quran is included (Tanzil Uthmani text, unchanged). The recitation is streamed, so the TV needs the
    internet for it.

## 3.16

- Move to the beat: the motion sensor can be set up for the way you hold the phone. Stand still, take one step to the
  right, and the phone learns where your right is. The sensor also resets itself during the 3-2-1 countdown.

## 3.15

- Move to the beat: a figure now stands on the track and copies every move the phone sends (step, jump, squat), before
  the round as well, so you can see that your moves arrive.
- The phone shows what the motion sensor feels as a live bar, and says plainly when there is no signal. The sensor
  needs a lighter push by default and also works before the round starts.

## 3.14

- New game: **Move to the beat**, a workout on the beat for one or two players. Moves run towards you on a track: step
  left, step right, jump or duck when they reach the gold line. The phone in your hand is the motion sensor; four
  buttons do the same by touch. Timing gives Perfect or Good, streaks multiply the score, and the music is generated
  by the app at three speeds.

## 3.13

- New game for the whole room: **flags, capitals and spelling**. One question on the TV, everybody answers on their
  phone, and faster right answers earn more. 76 countries with their flags; spelling uses the word bank and says the
  word aloud on the TV and on the phone.
- **Call the family**: ready messages such as "Dinner is ready" or your own text appear on the TV with a chime, now or
  every day at a set time.
- **Kids' chores**: a list of chores with points. A finished chore adds its points to the family board and the TV
  celebrates. Chores open again every day.

## 3.12

- The phone page can live on the phone's home screen with its own icon, like an app. The settings tab shows the steps for
  Android and for iPhone.

## 3.11

- Four more insects for the prank, next to the fly: cockroach, spider, ant and wasp. The crawlers run without a buzz and
  scurry off the screen; the wasp flies and buzzes like the fly.

## 3.10

- New prank: a person's shadow crosses the bottom of the picture, head and shoulders only, like somebody walking in
  front of a cinema screen. A man walks from right to left, a girl from left to right.

## 3.9

- The fly prank: a size slider (40% to 500%) and a soft shadow under the insect, so it looks like it is sitting on the
  glass. The shadow moves away and fades when it takes off.

## 3.8

- The phone page now fits every screen: phones, tablets and laptops, upright or sideways. Cards flow into two or three
  columns on wide screens, the tabs move to the side when the screen is sideways, and the game controllers use the
  space they have.

## 3.7

- The app has a new name: **Lamma** (لمّة, a family get-together), with a new mascot icon and TV banner.
  Earlier versions were called TV Draw. It installs over them as an update.

## 3.6

- New Family tab on the phone page.
- Family hall of fame: every named player collects points from all five games, with weekly champions
  (player of the week, math champion, word champion). The board is saved on the TV.
- Quick vote: ask a question with two to four choices; everyone votes from their phone and the result shows on the TV.
- Family timer: a countdown in the corner of the TV with a big alert and a chime when time is up.

## 3.5

- A shared look for the whole app: one cartoon font for Arabic and English on the TV and on the phone page, one colour
  palette, the same title ribbon, start button, countdown and winner confetti in every game.
- Space Race redrawn in a colourful cartoon style: painted space background, cartoon spacecraft and planet, drifting
  stars, shooting stars, animated flames and a stretch when a rocket is pushed.
- New app icon and TV banner.

## 3.4

- New game: Space Race, a vocabulary race for up to 6 players. An English word appears on the phone and the player
  picks its Arabic meaning; correct answers move a rocket across the TV.
- A bank of 1,000 words in ten "galaxies", kept in `app/src/main/assets/data/words_bank.json`.
- Words answered wrongly come back until they are answered right twice; mastered words do not repeat until the galaxy is finished.
- Speed bonus, turbo after three in a row, a golden meteor every fifth question, Robo-X for a lone player,
  new rockets every 50 mastered words, and a review board of missed words at the end.

## 3.3

- New game: Math Tug of War for up to 6 players in two teams. Solve sums on your phone to pull the rope;
  easy, medium, hard or a level that gets harder; knockout, time limit and sudden death; the computer plays for an empty team.

## 3.2

- Voice changer for the microphone: monster, deep man, woman, child, chipmunk, robot, alien and cave echo.
- TV box volume from the phone: up, down and mute.

## 3.1

- Live camera: a phone shows its camera in a corner of the TV, like a reporter at home. Choose the corner and the
  size (up to full screen), switch between front and back camera, and optionally send your voice too.

## 3.0

First public release.

- English and Arabic on both the TV and the phone page. The TV follows its system language; the phone page follows
  the browser language and has a language switch.
- Translations live in plain files, so a new language needs no code changes (see `docs/TRANSLATING.md`).
- Every TV now creates its own HTTPS key on first run. No key ships inside the app.
- Games: basketball, air hockey and snake, for one or two players.
- Drawing with ten tools, six page styles, laser pointer and spotlight.
- Family comments, emoji, live microphone and pictures on the TV.
- Pranks: cracked screen, fly, lion and a fake shutdown message.
- Prayer alert with offline prayer-time calculation.
