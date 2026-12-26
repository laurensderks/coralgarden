window.loadReefGLB = async function(id) {
  if (!/^(?:(?:3[1-5]|40)(?:-mid|-far)?|48|50|56)$/.test(String(id))) throw Error('Unknown animal')
  const r = await fetch('dive/'+id+'.glb')
  if (!r.ok) throw Error('Reef animal download failed '+id)
  return new ReefPreviewThree.GLTFLoader().parseAsync(await r.arrayBuffer(),'')
}

window.reefRecords.push(...[
  {
    "id": "50",
    "commonName": "Green turtle",
    "scientificName": "Chelonia mydas",
    "inspector": {
      "fact": "Adult green turtles mostly eat seagrasses and algae. Like all sea turtles, they breathe air and must return to the surface. Look for a rounded snout and a smoother shell than the hawksbill’s.",
      "lookFor": "Follow a glide between two sets of front-flipper strokes.",
      "question": "How does the turtle slow down as it approaches the food? Watch the front flippers and then the rear ones.",
      "references": [
        {
          "title": "Great Barrier Reef Marine Park Authority · Marine turtles",
          "url": "https://www.gbrmpa.gov.au/learn/animals/marine-turtles"
        },
        {
          "title": "NOAA Fisheries · Green turtle",
          "url": "https://www.fisheries.noaa.gov/species/green-turtle"
        }
      ]
    }
  },
  {
    "id": "51",
    "commonName": "Bargibant’s pygmy seahorse",
    "scientificName": "Hippocampus bargibanti",
    "inspector": {
      "fact": "This tiny fish grows to about 24 mm tall. It curls its tail around a sea fan, a coral made of many tiny animals called polyps. The bumps on the seahorse look like those polyps.",
      "lookFor": "Trace one branch past the pink bumps. Watch what moves with the branch and what moves on its own. Look closely at the mouth, the cheek behind the eye and the tiny fin. Which two move together?",
      "question": "Which clues helped you decide where the coral ends and the seahorse begins?",
      "references": [
        {
          "title": "Fishes of Australia · Hippocampus bargibanti",
          "url": "https://fishesofaustralia.net.au/home/species/1540"
        },
        {
          "title": "Australian Museum · Pygmy seahorse and sea fans",
          "url": "https://australian.museum/learn/animals/fishes/pygmy-seahorse-hippocampus-bargibanti-whitley-1970/"
        },
        {
          "title": "Reijnen and colleagues · Pygmy seahorses and their hosts, figure 2A",
          "url": "https://pmc.ncbi.nlm.nih.gov/articles/PMC3131065/"
        },
        {
          "title": "Project Seahorse · How seahorses move and how height is measured",
          "url": "https://projectseahorse.org/saving-seahorses/seahorse-faqs/"
        },
        {
          "title": "Deep Marine Scenes · Pygmy seahorse close-up from 0:41",
          "url": "https://youtu.be/9cNT4XwOkoM?t=41"
        },
        {
          "title": "University of Washington · Pygmy seahorse anatomy",
          "url": "https://depts.washington.edu/fhl/tidebites/Vol62/index.html"
        }
      ],
      "catalogueNotes": [],
      "discovery": {
        "prompt": "Look at the rounded part of the body just above the tail. What might be inside?",
        "label": "Check your prediction",
        "answer": "This male is pregnant! The female placed her eggs in a pocket called a brood pouch under his trunk. The young grow there until he gives birth. A round belly alone is only a clue.",
        "followUp": "What could you observe over time to test your idea?"
      }
    }
  },
  {
    "id": "52",
    "commonName": "Thorny seahorse",
    "scientificName": "Hippocampus histrix",
    "inspector": {
      "fact": "This seahorse can grow to 15 cm tall. It often holds on to a sponge or soft coral. Look for a long snout and sharp spines that often have dark tips.",
      "lookFor": "Follow the curve of the tail to the sponge. Compare the head and the tail as the water changes direction.",
      "question": "What stays in place as the water moves, and how does this compare with the pygmy seahorse?",
      "references": [
        {
          "title": "Fishes of Australia · Hippocampus histrix",
          "url": "https://fishesofaustralia.net.au/home/species/2696"
        },
        {
          "title": "Project Seahorse · How seahorses move and how height is measured",
          "url": "https://projectseahorse.org/saving-seahorses/seahorse-faqs/"
        },
        {
          "title": "Harasti (2015) · Thorny seahorses measured at Port Stephens, Australia",
          "url": "https://www.cambridge.org/core/journals/marine-biodiversity-records/article/abs/range-extension-and-first-occurrence-of-the-thorny-seahorse-hippocampus-histrix-in-new-south-wales-australia/8630113EA403374F4E777DDBF73F288B"
        }
      ],
      "catalogueNotes": []
    }
  }
])
