BANGLADESH OPEN WORLD

HOW TO RUN ON WINDOWS
1. Right-click the zip > "Extract All" > "Extract". Use a NEW folder (do not mix with Stage 1).
2. Install Visual Studio Code (free): https://code.visualstudio.com
3. In VS Code, open Extensions (left side), search "Live Server" (by Ritwick Dey), click Install.
4. File > Open Folder > choose the folder that directly contains index.html.
5. Right-click index.html > "Open with Live Server". Use Chrome or Edge.
After installing, no internet is needed (Three.js 0.160.0 is in the vendor folder).

CONTROLS
W A S D / arrows  walk or drive        Shift  run
Space             jump / brake         E      get in, get out, enter shop
M                 world map            V      first / third person
R                 rain on / off        F2     road check and debug view
Esc               pause (also frees the mouse so you can click the minimap)

At the start screen, choose shirt, trousers, skin and hair colors. The pause menu
lets you reopen character customization. Press E near a passenger boat at a
river dock to board; use WASD to steer and E again near the bank to get out.

FILES
index.html, src/styles.css      page and design
src/main.js                     connects everything
src/world/RoadNetwork.js        the ONE road dataset (3D, maps, traffic, GPS)
src/world/*.js                  city, village, buildings, places, rain, debug view
src/vehicles/                   9 vehicle types and driving
src/traffic/                    traffic, lights, police, pedestrians
src/map/                        minimap and full map
src/navigation/                 A* route finding and turn directions
src/shops/                      showrooms and shops
src/player, src/systems, src/ui character, keyboard/mouse, saving, menus
tests/roads.test.js             road and GPS tests (optional, needs Node.js)
