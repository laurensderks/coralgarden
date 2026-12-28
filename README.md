# Into the Current · Coral Garden

This repository contains the student edition of the Great Barrier Reef dive. It runs in a WebGL 2 browser. The 50 illustrated observations, two 3D study viewers and searchable field guide use the files inside `site`. The student copy omits the project brief, research boards, Blender scenes and Unreal projects. The thorny seahorse photo link goes to Fishes of Australia. The turtle uses the same model as the offline dive, served as a binary GLB.

Use `?watch=64` for the colonial hydroids or `?watch=64&part=polyp` to follow a drifting larva into a polyp’s mouth. Try Add plankton during digestion or Reverse flow to change the direction of approach. Click a stem for field notes, or select Hydroid colony from the night dive stations to watch for light along the branches.

Use `?night=1` to enter the north passage with the lights off. The moon menu includes time, lamps, stations, special nights and a local photo notebook. Use `?watch=60` for a single twofin flashlightfish. Photos and notes are stored in the current browser profile and can be downloaded locally. The optional hydrophone produces simulated sound.

## Publish with GitHub Desktop and Render

1. Open GitHub Desktop. Choose **File → Add local repository**. Select this folder, **Coral-Garden**, which contains `render.yaml`. Check that the title shows Coral-Garden.
2. Click **Publish repository**. Keep **Keep this code private** ticked. Sign in to GitHub if prompted. The upload contains several files larger than GitHub’s browser upload limit. [GitHub Desktop instructions](https://docs.github.com/en/desktop/adding-and-cloning-repositories/adding-an-existing-project-to-github-using-github-desktop).
3. In the [Render Dashboard](https://dashboard.render.com/), choose **New → Blueprint** and connect the new GitHub repository. Give Render access to that repository. Select the branch containing `render.yaml`, keep the default Blueprint path and give the Blueprint a name.
4. Confirm that Render lists one static site called **into-the-current-reef**. Click **Deploy Blueprint**. When it is live, open the assigned HTTPS address on a school laptop. [Render guide](https://render.com/docs/infrastructure-as-code).
5. Check **Explore**, **Field guide**, **Shelter**, **Polyps** and **Follow**. Share the site address with the class once it works on the school network. The website is public, including the downloadable browser assets. A private GitHub repository keeps the repository private. The search indexing hint provides no access control.

The manual equivalent in Render is **New → Static Site**, build command `node verify.mjs`, publish directory `site`, with the root directory left blank. Choose just one deployment method. The verification step checks file names, links and checksums. No server process, database or API key is needed.

## Lesson links

Append the following paths to your site address.

| Destination | Path |
| --- | --- |
| Garden | `/` |
| Searchable field guide and introductory video | `/reef-guide.html` |
| Yellow-knobbed sea slug on the west terrace | `/?watch=31` |
| Blue sea star and the movable biofilm patch | `/?watch=32` |
| Long-spined sea urchin on the south rim | `/?watch=33` |
| Night ledge and crimson soldierfish | `/?watch=34` |
| Slender squirrelfish | `/?watch=35` |
| Cauliflower coral | `/?watch=12` |
| Broadclub cuttlefish in the east channel | `/?watch=40` |
| School of 30 yellowtail fusiliers | `/?watch=59` |
| Shoal weed meadow | `/?watch=58` |
| Seaweed and coral tour | `/?watch=57` |
| Whitetip reef shark | `/?watch=48` |
| Sharksucker and changing hosts | `/?watch=56` |
| Green turtle | `/?watch=50` |
| Pygmy seahorse | `/?watch=51` |
| Thorny seahorse | `/?watch=52` |

## Teaching with the garden

**Explore** offers six stops and a searchable list. Each resident has a question, observation prompt, sources, an explanation and a second resident to compare. The field guide includes a short investigation and teacher notes.

In daylight, follow a puller, humbug or anemonefish and choose **Add plankton**. Try **Reverse flow** and watch which way the fish turn. With a humbug, choose **Shelter** and watch the five fish return to separate gaps.

Follow the butterflyfish, parrotfish, rabbitfish or unicornfish and choose **Next feeding patch**. Watch how the fish finish a bite, cross the reef and line up with a new feeding surface. They also make these trips on their own.

At the night ledge, choose **Both fish** and switch from **Day** through **Dusk** to **Night**. Compare feeding heights, then choose **Hide prey**. Look for daytime feeders heading back to cover and the goatfish sweeping the sand. Movement on the three rock shelves is accelerated. Prey, biofilm location, travel rates and the garden layout are teaching choices.

## Operating notes

The initial dive loads the turtle, shark, remora and a 0.68 MB distance model of the cuttlefish. The shark and remora add about 19.5 MB before transfer compression. The five new residents start with distant models and load finer geometry on approach. The 18 nursery groups reuse procedural meshes across 68 placements. The east channel and north ledge bring the garden to 7.75 m by 6.50 m. The cuttlefish samples planted colony cover and height along its circuit and switches to closer detail as needed. The shoal weed meadow uses a 2.5 cm grid to cover 60% of the exposed sand. That percentage refers to meadow area in this scene. It is not an estimate for the Great Barrier Reef. Additional models load as needed. Check the [Render usage dashboard](https://dashboard.render.com/) after a small trial. Actual network transfer depends on caching, compression and the students' choices. Keep an eye on the workspace bandwidth allowance.

Run `node verify.mjs` before each release. For local viewing serve `site` over HTTP. In the original project the separate export script regenerates the student edition and checksums. Review the changes in GitHub Desktop before pushing a new version. Render normally redeploys from the connected branch after a push.
