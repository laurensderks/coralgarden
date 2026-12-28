/* ID, partner, interpretation and next observation. Reused in the field
   guide and the live Inspector, including the two shorter teaching dives. */
;(()=>{
 const lessons=[
 ['01','02','Each cup houses a coral animal. A gap between branches can shelter a much larger neighbour.','Point to one cup and one fish-sized gap. Which would disappear first if the branch tips broke off?'],
 ['02','03','A goby can stay inside the branches while a puller moves out above them. Both use the coral.','Watch each for ten seconds. Mark the farthest point each reaches from cover.'],
 ['03','34','The puller and soldierfish both take drifting animals. A count made in daylight can miss a feeding group.','Where would you look for plankton feeders after dark?'],
 ['04','23','Many tiny polyps build the boulder. A mushroom coral can be one large polyp.','Draw the repeating unit on each surface. Can the outline alone tell you how many animals there are?'],
 ['05','25','Both seaweeds have joints. Their mineral-rich segments can contribute grains to reef sand.','Sketch the shape of a segment from each. Which clues might remain in a broken piece?'],
 ['06','07','The anemone’s foot stays attached. Its moving tentacles give the anemonefish a changing space to shelter in.','Reverse the current. Does the fish cross the same part of the tentacle fringe each time?'],
 ['07','02','The white bar lets you follow an individual as it slips among the tentacles. The goby uses much more rigid cover.','How might a change in current affect the entrances to these two shelters?'],
 ['08','16','The clam draws water in through the long opening in its mantle. Water leaves through the shorter, raised tube. The mantle can fold in while the hard shell keeps its shape.','Compare Shell with In reef. Pass a shadow over the clam and watch how far the blue edge moves past the pale ridges.'],
 ['09','10','A butterflyfish can eat living polyps. A parrotfish at an algal patch has a different food source.','Freeze a mouth near the reef. What further evidence would confirm what the fish swallowed?'],
 ['10','33','Both are grazers. One brings a beak to the surface, while the other has a mouth underneath its body.','Which mouth is easier to see? Explain why movement across algae alone cannot confirm a bite.'],
 ['11','21','Fused branches make a broad roof. A thicket of staghorn can have many more ways in and out.','Trace a path for a small fish below each colony. Where could a bigger fish follow?'],
 ['12','14','Closely spaced branches leave openings small enough for a humbug to enter.','Choose Shelter twice. Do the fish all use the same entrance?'],
 ['13','12','An opening can shelter the crab. In some coral crabs the claws can also help defend the host.','What would you need to see before claiming that this crab defended its coral?'],
 ['14','03','Both fish can use branches as refuge. The black bars help you follow one humbug as it turns.','Compare how far the two groups move out of cover before turning back.'],
 ['15','16','A pair of spiral crowns belongs to one worm. The neighbouring coral has many individual polyps.','Compare the parts that withdraw. What stays visible on the surface?'],
 ['16','17','The flowerpot’s hard skeleton can become visible as the tissue pulls in. Leather coral has a different support system.','Sketch one patch of each with the polyps out and again as they withdraw.'],
 ['17','20','The broad top belongs to a soft coral animal. The fan-shaped seaweed is an alga.','Find a feature that shows why a broad, flexible shape is a poor guide to relatedness.'],
 ['18','19','The smaller fish gains food by picking parasites from visitors. The larger fish can benefit from their removal.','Watch the station. Mark the start and end of each pause. Which animal moves more during the visit?'],
 ['19','28','A pause for cleaning and a dip towards sand can serve different purposes. A glidergoby also sorts sediment for food.','Look for grains leaving the gill openings. What could distinguish a cleaning visit from a feeding stop?'],
 ['20','24','The rolled margin of a fan differs from the pointed rim of the spiny brown seaweed.','Compare both outlines in silhouette. Which features would you want to check under magnification?'],
 ['21','01','Both colonies build shelter in three dimensions. Branch spacing changes the sizes of the openings.','Use the same imaginary fish in both sketches. Where could it turn around?'],
 ['22','23','The winding valleys on a maze coral separate it from the radiating ridges of a mushroom coral.','Trace one ridge from the edge inwards. Does it lead towards one centre?'],
 ['23','04','A single large mushroom coral polyp has one central mouth. Many much smaller polyps share the boulder.','Would counting coral shapes give a reliable count of polyps?'],
 ['24','57','The holdfast grips the reef. The upper blades can move much more than the attachment point.','Reverse the flow. Compare the travel of the base and the tip of each seaweed.'],
 ['25','58','This green alga has joined segments. Shoal weed is a flowering plant with leaves, roots and horizontal stems.','Draw the exposed parts of both. Which parts would you need to look for under the sand?'],
 ['26','27','Both browse algae. The size and location of a patch can affect which fish can reach it.','Pause each at its lowest point. What lies directly in front of the mouth?'],
 ['27','10','Browsing a tall alga and scraping short turf can both transfer energy from algae to fish.','Draw a separate food-to-consumer arrow for each fish and label the material under its mouth.'],
 ['28','29','A goby sorts grains for small animals. The cucumber swallows sediment containing organic material.','Watch both at the sand. Which leaves a visible cloud and what might the cloud conceal?'],
 ['29','30','A coating of sand can obscure the cucumber. High-set eyes stay visible above the flattened ray.','Sketch each against the bottom. Which outline is easier to lose from above?'],
 ['30','28','A wave passes along the ray’s broad fins. The goby can hold above the sand with smaller fins.','Follow the edge of the disc through one turn. What changes on the inside of the bend?'],
 ['31','32','A sea slug glides on a broad muscular foot. A sea star uses many small tube feet. These movements are sped up.','Use a fleck of rock as a marker. Compare how each animal changes direction.'],
 ['32','31','The green patch stands for biofilm, a thin community of living things. Moving it tests a possible route. The model cannot tell us how the animal detects food.','Move biofilm twice. Record the leading arm each time. What else might affect the route?'],
 ['33','10','Researchers recorded waving spines when a shadow crossed this species. The ring near the top is separate from the mouth below.','Choose Pass shadow. Compare the spine tips before, during and after the shadow. Does the whole animal move as far?'],
 ['34','35','At night a soldierfish can take zooplankton in the water. Watch the slender squirrelfish search closer to the bottom. The specks stand for prey.','Try Both fish and Night. Hide prey, then add it again. What changes first?'],
 ['35','34','This squirrelfish hunts at night and can eat small crustaceans. The low runs and pauses show one possible search pattern.','Compare the height of both fish above the bottom. Why might a daytime survey miss these searches?'],
 ['40','08','The cuttlefish can raise small skin bumps called papillae. A changing outline and a change of colour are different clues.','Pause over coral and try Flatten skin. Which clues remain? Compare them with the rigid ridges of the clam.'],
 ['48','56','The head changes course before the bend reaches the tail. A remora attached to the body travels with that part of the shark.','Compare a turn while the remora is attached with one while it swims freely.'],
 ['50','30','The turtle must reach air to breathe. The ray can stay near the sand and pass water over its gills.','Choose Surface for air and follow the nostrils. What is the first part of the turtle to reach the surface?'],
 ['52','51','A coiled tail can anchor the animal while its body moves. The thorny seahorse here uses a sponge.','Choose Tail grip and Change perch. When is there a gap between the coil and the support?'],
 ['56','48','The disc is on top of the head. A crossing is easiest to confirm when you can see a gap at both hosts.','Choose Change host. Record the last clear contact and first new contact. Which frames are uncertain?'],
 ['57','58','A holdfast grips rock. Shoal weed is rooted in sand. Both can move in the same current.','Reverse flow and compare the tips. How would you tell which is the flowering plant?'],
 ['58','05','Shoal weed and paddle weed grow from stems in the sand. The green seaweed has chains of mineral-rich segments.','Find a three-pointed tip and a pair of oval leaves. Can you tell the two plants apart from the Meadow view?']
 ]
 const locations={"01": ["Hard coral", "Sheltered garden"], "02": ["Fish", "Sheltered garden"], "03": ["Fish", "Sheltered garden"], "04": ["Hard coral", "Sheltered garden"], "05": ["Green alga", "Sheltered garden"], "06": ["Anemone", "Sheltered garden"], "07": ["Fish", "Sheltered garden"], "08": ["Bivalve", "Sheltered garden"], "09": ["Fish", "Sheltered garden"], "10": ["Fish", "Sheltered garden"], "11": ["Hard coral", "Coral terrace"], "12": ["Hard coral", "Coral terrace"], "13": ["Crustacean", "Coral terrace"], "14": ["Fish", "Coral terrace"], "15": ["Tube worm", "Coral terrace"], "16": ["Hard coral", "Coral terrace"], "17": ["Soft coral", "Coral terrace"], "18": ["Fish", "Cleaning station"], "19": ["Fish", "Cleaning station"], "20": ["Brown alga", "Coral terrace"], "21": ["Hard coral", "Lagoon edge"], "22": ["Hard coral", "Lagoon edge"], "23": ["Hard coral", "Rubble apron"], "24": ["Brown alga", "Lagoon edge"], "25": ["Green alga", "Sand channel"], "26": ["Fish", "Lagoon edge"], "27": ["Fish", "Lagoon edge"], "28": ["Fish", "Sand channel"], "29": ["Sea cucumber", "Sand channel"], "30": ["Fish", "Sand channel"], "40": ["Cuttlefish", "East channel"], "48": ["Fish", "Outer slope"], "50": ["Reptile", "Open channel"], "51": ["Fish", "Deep reef slope · living Muricella sea fan"], "52": ["Fish", "Separate reef slope · branching sponge beside sand"], "56": ["Fish", "Outer slope"], "57": ["Brown seaweed", "Western beds"], "58": ["Seagrass", "East channel"], "59": ["Fish", "Open water"]}
 for(const r of reefRecords)if(locations[r.id])[r.group,r.zone]=locations[r.id]
 const index=new Map(reefRecords.map(r=>[r.id,r]))
 for(const [id,compare,answer,followUp] of lessons){
   const r=index.get(id)
   if(r)Object.assign(r.inspector,{compare,discovery:{label:'Check your ideas',answer,followUp}})
 }
 for(const [id,compare] of [['51','52'],['59','03']]){
   const r=index.get(id);if(r)r.inspector.compare=compare
 }
 // Older teaching dives use this question index before opening a card.
 const prompts=window.reefObservations??={}
 for(const r of reefRecords){
   const s=r.inspector,ref=s.references[0]
   prompts[r.id]??={name:r.commonName,latin:r.scientificName,group:r.group,fact:s.fact,observe:s.question,source:ref.title,url:ref.url,look:s.lookFor}
 }
})()
