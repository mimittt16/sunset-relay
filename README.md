# Sunset Relay

An endless three-lane arcade drive through a low-poly coastal sunset. A turquoise coupe, striped sun, palm silhouettes and gold rings mark the route. Dodge the red barricades and chase your personal best.

## Play

Open index.html directly in a modern browser, or run the following from this folder with Python 3 and visit http://127.0.0.1:8000.

    python3 -m http.server 8000 --bind 127.0.0.1

No build step or downloads. The six files can also be hosted together on a static website.

| Action | Keyboard | Touch |
| --- | --- | --- |
| Start, resume or restart | Space or click the button | Tap the main button |
| Change lane | Left / Right or A / D | Swipe sideways or tap arrows |
| Jump | Space, Up or W | Swipe up or tap Jump |
| Pause | P or Escape | Tap II |
| Sound | Click Sound | Tap Sound |

Each distance unit earns one point. A gold ring adds 50. Stay low for rings and jump just before a barrier, or follow the rings to a clear lane. A collision ends your run. Level increases every 240 units. Speed tops out at 32 units per second. Later stretches can block two lanes at once.

## How it works

- index.html and style.css provide the menus, sky and responsive controls.
- scene.js builds the 3D geometry, directional face shading, ground shadow, fog and particles. WebGL draws the scene in one batch. A simpler Canvas projection runs if WebGL is unavailable.
- game.js handles procedural rows, movement, collisions, score and optional synthesized Web Audio. Switching away pauses play.

Only the best score is saved to local storage when available. No network requests beyond loading the game files. No tracking, accounts or ads.

## License

MIT. See LICENSE.
