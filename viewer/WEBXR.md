# VedaShield anatomy explorer

## Run on your computer

1. Install Node.js 24 LTS and Git.
2. Open a terminal and paste these commands, one line at a time.

   ```sh
   git clone --branch vedashield-fresh-build --single-branch https://github.com/sheevu/demo-2d-anatomy.git
   cd demo-2d-anatomy/viewer
   npm ci
   npm run dev
   ```

3. Open the localhost address printed in the terminal. Stop the server with Ctrl+C.
   The viewer includes its OBJ files. Git LFS is only needed for optional Blender projects.
4. Choose a chapter at the bottom. In **Layers & view**, toggle a tissue, adjust opacity and try **Explode**. Drag to orbit and pinch or scroll to zoom. Select an organ to check its English, Latin and Hindi labels. Try **Isolate structure**, **Show surrounding anatomy**, and **Reset view**.
5. To check builds, run `npm run lint` and `npm run build`. The deployable site is in `dist/`.

## Test on a phone in AR

1. Open the existing [private VedaShield preview](https://vedashield-anatomy-preview.sheevumgoel.chatgpt.site) from a supported phone, signed in as the site owner. Native AR requires HTTPS with WebXR immersive AR, plane hit testing and DOM overlay. Use a compatible Android phone with Chrome and Google Play Services for AR. A plain HTTP LAN address is suitable for standard 3D testing.
2. Tap **Enter AR**, grant the camera permission, and slowly aim at a well-lit floor or table. When the ring appears, tap the camera view. Repeat with a wall to check vertical placement. The model should stay upright.
3. Open **Layers & view**. Try **Tabletop**, **Life-size**, the rotation slider, opacity, and tissue checkboxes. Walk around the placement and confirm the model stays in place. AR uses device tracking for viewpoints and the standard viewer uses orbit controls.
4. Tap a mesh in the camera view and check the context card. Switch chapters and confirm the active structure and filter update. Overlay taps should operate the controls without placing or selecting the model behind them.
5. Tap **Reset anchor** to place again, then **Exit AR**. Confirm the chapter and anatomy settings carry back into standard 3D. Repeat enter and exit. Test system exit and camera permission denial. An unsupported device should still open standard 3D.
6. Check the 30 FPS target on a physical phone after assets load, with a full-body view and with several translucent layers. Record the phone, browser, system selected and observed frame rate. Performance depends on device and scene complexity.

## Where to make changes

- `src/xr/useAnatomyAR.ts` handles support checks, session lifecycle, hit testing setup and fallback feedback.
- `src/xr/ARPlacement.tsx` updates the reticle, attaches the model to an optional native anchor or a pose in the local XR space, and raycasts XR taps.
- `src/components/ExplorationHUD.tsx` contains the shared layer dock, context card and chapter stepper.
- `src/components/AtlasViewport.tsx` renders the same anatomy assets in either mode.
- `src/store/anatomyStore.ts` owns the shared anatomy settings and selection.

The bundled manifest has 59 meshes across five tissue layers. The viewer retains the reference atlas at `/reference.html`. Native anchor support and wall tracking are device-dependent.
