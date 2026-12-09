/*
  capabilities.js - what each kind of equipment is FOR (decision 59).

  Used by js/search.js (purpose search) and js/app.js (the "Browse by what
  you need" tiles). Plain data, no code.

  WHY THIS FILE EXISTS
  The brief says the equipment "may not be widely known to potential users".
  A visitor who doesn't know a machine's name describes what they want to DO:
  "separate blood samples", "test a drone propeller", "keep samples frozen".
  None of those words is in the equipment names, so a name search finds
  nothing (0 of 18 purpose tests passed before this file; tests/test_queries.md).
  This file is the missing knowledge: for each kind of work, the words a
  visitor might use, and how to recognise the equipment that does it.

  HOW ONE ENTRY WORKS
    label  - short name shown on the "Browse by what you need" tile
    blurb  - one plain-English line under it: what this equipment is for.
             General knowledge about the TYPE of equipment, never a claim
             about one specific machine (the data has no descriptions).
    query  - a plain description of the need. Typing it always finds this
             need (it counts as one of the "asks" phrases). A click on the
             tile does NOT search for it: the tile shows exactly the listings
             under this need (search.listingsFor), because a typed search
             would also add listings that share a word with it ("SAMPLE CELL"
             for "separate samples").
    asks   - phrases a visitor might type for this need. A phrase counts when
             ALL its words are in the search, in any order ("blood" alone,
             or "spin" together with "blood"). Words are compared the same
             way as everywhere else in search.js: endings removed, small
             typos allowed, so "separating" also matches "separate".
             Ambiguous words only appear inside a longer phrase: "spin"
             alone also means spin coating, so it's only here as "spin blood",
             "spin sample", etc.
    finds  - phrases that identify this kind of equipment in a NAME
             ("centrifuge", "sorvall st8"). Listed from most to least typical:
             when a search matches only by purpose, equipment found by an
             earlier phrase ranks higher (wind tunnels before PIV cameras for
             "drone propeller").
    excludes (optional) - names that contain a "finds" phrase but are a
             different kind of equipment ("Centrifugal Fan" is not a centrifuge).

  WHAT THIS IS NOT
  It's a hand-written map, so it will never be complete and can be wrong in
  both directions. It never changes the data and never hides a result: purpose
  matches are added AFTER the normal word matches, are labelled on the card
  ("Suggested for: …"), and every list here can be read and corrected.
*/

export const CAPABILITIES = [
  {
    id: "separate",
    label: "Separate samples",
    blurb: "Centrifuges spin tubes very fast to separate blood, cells, DNA or proteins.",
    query: "separate samples",
    asks: [
      "separate", "separation", "separator", "blood", "serum", "pellet", "sediment",
      "spin blood", "spin sample", "spin tube", "spin down", "isolate cell", "isolate dna",
      "isolate protein", "extract dna", "purify dna", "urine", "supernatant",
    ],
    finds: ["centrifuge", "microcentrifuge", "sorvall st8", "sorvall st8r", "allegra x-30r", "fiberlite rotor"],
    excludes: ["centrifugal", "biomate"],
  },
  {
    id: "microscopy",
    label: "See tiny details",
    blurb: "Microscopes, from simple stereo scopes to confocal and electron microscopes, for cells, tissue, surfaces and materials.",
    query: "see tiny details",
    asks: [
      "tiny detail", "tiny", "magnify", "magnification", "microscopy", "close", "nanoscale",
      "nano scale", "microscale", "microstructure", "morphology", "bacteria", "microbe",
      "microorganism", "see cell", "view cell", "image cell", "look cell", "observe cell",
      "see tissue", "image tissue", "view tissue", "histology", "tissue slice", "topography",
      "grain structure", "fracture surface", "surface detail", "inspect surface", "atomic",
      "electron microscopy", "fluorescence imaging", "cell structure", "see inside cell",
    ],
    finds: [
      "microscope", "confocal", "fesem", "helios", "ion beam", "sem workstation", "airyscan",
      "veecoafm", "metallograph", "macro view", "cell imager", "imager live cell", "leica dm750",
      "leica z16", "stereomicrosc", "microscope controller", "profilometer", "optical profiler", "inverted micros",
      "axio vert", "stereo zoom", "dm4000b", "a1-r", "spm", "stemtem", "ix73", "cryostat cm1860",
      "cryostat ec70", "vt1000s", "vt1200",
    ],
    excludes: ["micromanipulator"],
  },
  {
    id: "flow",
    label: "Airflow & fluid flow",
    blurb: "Wind and water tunnels, flow benches and flow cameras (PIV) for aerodynamics and fluid mechanics.",
    query: "airflow and fluid flow",
    asks: [
      "aerodynamic", "aerodynamics", "drone", "propeller", "airfoil", "wing", "drag", "lift",
      "turbulence", "turbulent", "wind speed", "wind load", "flow visualization",
      "fluid dynamics", "fluid mechanics", "flow velocity", "water flow", "pipe flow",
      "hydrodynamic", "aircraft", "airplane", "car aerodynamics", "air resistance",
      "blade", "rotor", "wind energy", "fluid flow", "air flow", "airflow", "flow field",
      "boundary layer", "wake",
    ],
    finds: [
      "wind tunnel", "windtunnel", "water tunnel", "airflow", "drags lift", "piv",
      "velocimetry", "anemometer", "sonic an", "csat3", "windcube", "multichannel cta",
      "fluid friction", "fluid apparatus", "fluid fraction", "flow apparatus",
      "hele-shaw", "hydrostatics", "hydraulic bench", "streamlines", "shadowgraphy",
      "wave generator", "pressure scanner", "wind turbine",
    ],
    excludes: ["particle sizer"],
  },
  {
    id: "strength",
    label: "Test strength",
    blurb: "Machines that pull, press, bend, twist or hit a sample until it breaks, to measure how strong and stiff a material is.",
    query: "test strength",
    asks: [
      "strength", "strong", "break", "breaking", "pull apart", "stretch", "compression",
      "compress", "crush", "stress", "strain", "viscosity", "measure force", "force sensor", "elasticity", "elastic", "stiffness", "stiff",
      "toughness", "durability", "durable", "load test", "fatigue life", "material property",
      "material properties", "ductility", "bend test", "bending", "modulus", "young modulus",
      "impact resistance", "drop test", "fracture", "crack", "failure", "how much force",
      "indentation", "creep", "torsion", "twist", "mechanical testing",
    ],
    finds: [
      "instron", "tensile", "fatigue testing", "test machine", "materials test system",
      "biaxial tension", "biotester", "electrolforce", "semtester", "impact tester",
      "hardness", "nanoindentation", "nano identer", "nanoflip", "microsquisher",
      "dynamic mechanical analyzer", "psylotech", "biaxial inflation", "corrosion fatigue",
      "load cell frame", "gas gun", "torsion disk", "torson disk", "disk encoder", "torque upgrade",
      "rheometer", "load cell", "force meas", "torque transducer", "nano17", "408-ge transducer",
      "biopuls", "side-action", "sideaction",
    ],
    excludes: ["instron temperature chamber"],
  },
  {
    id: "freeze",
    label: "Keep samples frozen",
    blurb: "Lab freezers (including -80 °C ultra-low freezers) and refrigerators for storing samples.",
    query: "keep samples frozen",
    asks: [
      "frozen", "freeze sample", "store sample", "sample storage", "keep cold", "cold storage",
      "vaccine", "minus 80", "preserve", "preservation", "long term storage", "biobank",
      "cryopreserve", "cryopreservation", "refrigerate", "chill sample",
    ],
    finds: [
      "freezer", "cryocube", "ult fz", "refrigerator", "cryoplus", "chromatography refrigerater",
    ],
    excludes: ["freezerdryer", "dryer", "drier", "refrigerated"],
  },
  {
    id: "neuro",
    label: "Record brain & nerve signals",
    blurb: "Systems that record or stimulate electrical activity in the brain, nerves, muscles and living neurons.",
    query: "record brain signals",
    asks: [
      "brain", "neuron", "neuronal", "nerve", "neural activity", "brain signal", "brain activity",
      "brain wave", "eeg", "action potential", "patch clamp", "spike", "nerve stimulation",
      "stimulate nerve", "neuroscience", "spinal cord", "electrophysiology", "neural recording",
      "neural implant", "brain implant", "deep brain", "cortex",
    ],
    finds: [
      "neuropixel", "plexon", "omniplex", "cereplex", "neuralglider", "neuronexus",
      "electroencephalography", "neural st", "headstage", "multiclamp", "axopatch", "digidata",
      "mea plate", "maestro multiwell", "stimulator", "stimulat", "biphasic", "plexstim",
      "digitimer", "sigenics", "powerlab", "auditory workstation", "stereotaxic",
      "pipette puller", "micropipette puller", "microforge",
    ],
  },
  {
    id: "muscle",
    label: "Measure muscle activity",
    blurb: "EMG systems that record the electrical signals muscles make when they move.",
    query: "measure muscle activity",
    asks: [
      "muscle", "muscle activity", "muscle signal", "emg", "muscle fatigue", "muscle strength",
      "muscle contraction",
    ],
    finds: ["electromyography", "trigno", "emgsystem", "emg sys", "wireless emg"],
  },
  {
    id: "movement",
    label: "Track how people move",
    blurb: "Motion capture cameras, force plates, gait and balance systems for studying walking, running and rehabilitation.",
    query: "track how people move",
    asks: [
      "walk", "walking", "gait", "run", "running", "human movement", "body movement",
      "people move", "posture", "balance", "athlete", "sport", "sports", "jump", "joint angle",
      "prosthetic", "prosthesis", "rehabilitation", "rehab", "stroke recovery", "fall",
      "exoskeleton", "track motion", "motion tracking", "body tracking", "biomechanics",
      "biomechanical", "ground reaction force",
    ],
    finds: [
      "gait", "force plate", "motion capture", "vicon", "prime 17w", "polaris vega", "trakstar",
      "biodex balance", "treadmill", "bariatric stairs", "pneuwalker", "stroke training",
      "wearable metabolic", "musculoskeltal", "ipecs",
    ],
  },
  {
    id: "culture",
    label: "Grow & handle cells",
    blurb: "Incubators, sterile biosafety cabinets, shakers and anaerobic chambers for growing cells, bacteria and tissue.",
    query: "grow cells",
    asks: [
      "grow", "growing", "grow cell", "grow bacteria", "grow tissue", "cell culture",
      "tissue culture", "bacteria", "microbe", "yeast", "stem cell", "living cell", "live cell",
      "contamination", "tissue engineering", "organoid", "cell growth", "ferment", "fermentation",
      "virus", "viral", "pathogen", "biohazard", "germ", "sterile work", "work sterile",
      "count cell", "sort cell", "cell sorting", "flow cytometry", "cytometry",
    ],
    finds: [
      "incubator", "incub", "heracell", "hera vios", "hera 160i", "hera150i", "steri 160i",
      "steri-cycle", "biosafety", "biosaftey", "bio safety", "biologicalsafetycabinet",
      "biological cabinet", "bio cabinet", "bio-cabinet", "sterilgard", "safety cabinet", "nuaire",
      "sterile bench", "a2 bs", "orbital shaker", "culture shaker", "floor shaker",
      "shaker new brunswick", "shaker vwr", "shaker e25r", "innova", "anaerobic", "whitley",
      "bioreactor", "cell counter", "sorvall st8", "accuri", "facs",
    ],
  },
  {
    id: "bioprint",
    label: "Print living tissue",
    blurb: "Bioprinters: 3D printers that print with living cells and gels to build tissue.",
    query: "print living tissue",
    asks: [
      "print cell", "print living", "print tissue", "print organ", "living cell", "bioprint",
      "bioprinting", "bio print", "tissue scaffold", "scaffold", "hydrogel", "bioink",
      "artificial organ", "living tissue",
    ],
    finds: ["bioprint", "bio printer", "advance solution life"],
  },
  {
    id: "prototype",
    label: "3D print & prototype",
    blurb: "3D printers (plastic, resin, metal, ceramic) and 3D scanners for making and copying parts.",
    query: "make a prototype",
    asks: [
      "prototype", "prototyping", "rapid prototype", "additive", "additive manufacturing",
      "print part", "print plastic", "print metal", "resin", "filament", "mold", "molding", "injection molding", "3d model", "reverse engineer", "scan object",
    ],
    finds: [
      "3d printer", "printer 3d", "3d print", "3-d printer", "printer 3-d", "connex3", "fortus",
      "form 3", "mark two", "mojo", "replicator", "dimension elite", "asiga", "octave light",
      "envisionone", "metal printer", "stratasys", "3d scanner", "3d scanning platform", "einscan", "molding",
    ],
    excludes: ["biomate", "bioprint", "bio printer", "advance solution life", "vibrometer"],
  },
  {
    id: "machining",
    label: "Cut, machine & weld",
    blurb: "Lathes, mills, CNC machines, saws, waterjet and laser cutters, grinders and welders for making metal and plastic parts.",
    query: "cut machine and weld parts",
    asks: [
      "machining", "machinist", "cut", "cutting", "cut metal", "drill", "drilling",
      "fabricate", "metalwork", "machine shop", "shop tool",
      "steel part", "engrave", "engraving", "weld",
      "welding", "join metal", "solder", "lathe", "mill", "cnc", "trim",
    ],
    finds: [
      "lathe", "milling machine", "mill machine", "knee mill", "cnc", "jetmachining", "wazer",
      "water laser cutter", "laser cutter", "laser engraver", "engraver", "band saw",
      "band-saw", "speed saw", "diamond wire", "shear", "surf grinder", "grinder polish",
      "speciman cutter", "techcut", "abrasimet", "welder", "welding", "metal manufacture",
      "tooling", "protolaser", "arcwelding", "fronius", "polisher", "simiplimet", "simplimet",
    ],
    excludes: ["ball mill", "attritor", "pouch"],
  },
  {
    id: "thinfilm",
    label: "Coat & make chips",
    blurb: "Cleanroom-style tools that deposit thin films, coat and pattern wafers, and bond microchips.",
    query: "coat and make chips",
    asks: [
      "thin film", "film", "deposit", "deposition", "coating", "coat wafer", "wafer",
      "semiconductor", "chip", "microchip", "make chip", "cleanroom", "clean room",
      "nanofabrication", "microfabrication", "lithography", "photolithography", "epitaxy",
      "grow crystal", "vacuum deposition", "metal layer", "atomic layer", "integrated circuit",
      "transistor", "mems", "device fabrication", "sputter", "evaporate metal",
    ],
    finds: [
      "sputter", "electron beam evaporator", "e-beam evaporator", "thermal evaporator", "ald",
      "cambridge nanotech", "pld", "laser deposition", "epitaxy", "spin coater", "spin processor",
      "spinner programmable", "mask aligner", "wafer bonder", "wafer bonding", "wafer proc",
      "plasma clean", "plasma cleaner", "plasma activation", "hollow cathode", "wire bonder",
      "ball wire", "thermosonic", "reflow oven", "hfcvd", "heterostructure", "effusion",
      "k-cell", "crucible", "substrate holder", "pulseforge", "photonic curing",
      "langmuir-blodgett", "comma reverse", "dimple", "critical point dryer", "ion polishing",
      "thin-film measurement", "roll to roll", "plasma source", "pasma sourc", "high power plasma",
      "ion gun", "election gun", "electron gun", "beam flux",
    ],
  },
  {
    id: "composition",
    label: "Find out what it's made of",
    blurb: "Spectrometers, X-ray diffraction, chromatography and gas analysers that identify chemicals, elements and crystal structure.",
    query: "find out what it is made of",
    asks: [
      "made", "composition", "chemical composition", "identify", "identification", "impurity", "impurities", "purity", "molecular structure",
      "chemical bond", "elemental", "element", "crystal structure", "crystallinity",
      "phase identification", "trace gas", "detect gas", "gas leak", "air quality", "pollutant",
      "organic compound", "molecule", "spectroscopy", "chemical analysis", "material analysis",
      "surface area", "porosity", "pore size", "adsorption", "contact angle", "wettability",
      "surface energy", "hydrophobic", "molecular weight", "gas permeation", "permeability", "density",
      "water content", "moisture content", "voc",
      "fingerprint",
    ],
    finds: [
      "spectrometer", "spectometer", "ftir", "ft-ir", "raman", "xps", "esca", "chromatograph",
      "chromatography", "rga", "x-ray diffraction", "xray dif", "diffractomete", "vario el",
      "uv-vis", "cary 5000", "is50", "rheed", "leed", "gas anal", "spectrophotomet",
      "spectrofluor", "ellipsometer", "spectaleed", "analyzer gas", "spectrophoto",
      "stectrophotometer", "fluorometer", "coulometer",
      "physisorption", "chemisorption", "density analyzer", "density meter", "gpc", "dionex",
      "xray source", "hiden", "drop shape", "goniometer", "quartz microbalance", "qe65pro",
      "ppbrae", "860 kf", "genesis xm2", "sorption test", "flexstream",
    ],
    excludes: ["refrigerater", "particle", "dell", "laptop"],
  },
  {
    id: "particles",
    label: "Measure particles & aerosols",
    blurb: "Instruments that size and count particles, droplets and aerosols, from nanoparticles to dust.",
    query: "measure particles",
    asks: [
      "particle", "particle size", "nanoparticle", "aerosol", "dust", "smoke", "air pollution",
      "zeta potential", "emulsion", "droplet size", "powder size", "colloid", "inhaler", "spray",
      "pm2.5",
    ],
    finds: [
      "zetasizer", "particle sizer", "particle sizing", "multisizer", "mobility particle",
      "differential mobility", "optical particle", "cascade impactor", "aerosol",
    ],
  },
  {
    id: "heat",
    label: "Heat treat & high temperature",
    blurb: "Furnaces and ovens for annealing, sintering, melting, drying and curing at high temperature.",
    query: "heat treat",
    asks: [
      "anneal", "annealing", "heat treat", "heat treatment", "sinter", "sintering", "melt",
      "melting", "high temperature", "bake", "baking", "calcine", "calcination", "dry sample",
      "kiln", "cure", "curing", "ceramic", "harden", "anneal metal", "melt metal",
      "heat treat metal", "harden metal", "harden steel",
    ],
    finds: [
      "furnace", "oven", "split tube", "rtp", "arc melting", "high temperature box",
      "heater sys", "hot plate", "high temp stage",
    ],
    excludes: ["reflow oven"],
  },
  {
    id: "climate",
    label: "Temperature & humidity testing",
    blurb: "Chambers that hold samples at set temperatures and humidity, to test how products survive heat, cold and damp.",
    query: "temperature and humidity testing",
    asks: [
      "extreme temperature", "cold test", "heat test", "humidity", "humid", "climate",
      "weather", "environmental testing", "environmental test", "thermal cycling",
      "freeze thaw", "reliability", "aging", "ageing", "temperature testing", "cryogenic",
      "liquid nitrogen", "liquid helium", "very low temperature", "fire", "flammable", "burn test",
    ],
    finds: [
      "humidity test chamber", "test chamber humidity", "temperature chambe", "test chamber ats",
      "btx-475", "humidity generator", "humidity controlled", "instron temperature chamber", "cryostat", "flammability",
    ],
    // CM1860 and EC70 are tissue-slicing cryostats (under "See tiny details").
    excludes: ["cm1860", "ec70"],
  },
  {
    id: "thermal",
    label: "Measure heat flow",
    blurb: "Instruments that measure how materials store and conduct heat (DSC, thermal conductivity, heat exchangers).",
    query: "measure heat flow",
    asks: [
      "heat flow", "heat transfer", "thermal conductivity", "melting point", "glass transition",
      "heat capacity", "specific heat", "insulation", "thermal expansion", "conduction",
      "convection", "heat exchange", "phase change", "cooling performance", "thermal property", "refrigeration cycle",
      "heat pump", "air conditioning",
      "thermal properties",
    ],
    finds: [
      "scanning calorime", "calorimeter", "thermal analyzer", "thermal analysis", "sta 449",
      "colorime", "dsc", "thermal property", "diffusivity", "thermal conductivity", "heat exchanger",
      "cross flow exchanger", "emissivity", "natural conv", "te19 thermal", "vapor compression",
      "air cycle machine", "pumped two-phase",
    ],
  },
  {
    id: "cameras",
    label: "Cameras & imaging",
    blurb: "Scientific and microscope cameras, hyperspectral cameras and DSLRs for photos, video and image measurements.",
    query: "cameras and imaging",
    asks: [
      "camera", "photo", "photograph", "take picture", "picture", "video", "record video",
      "hyperspectral", "imaging", "image", "digital image correlation", "strain map",
      "low light", "fluorescence camera",
    ],
    finds: [
      "orca", "zyla", "scmos", "imager cx", "imager lx", "axiocam", "hyperspectral", "hyperspec",
      "snapscan", "camera", "camcorder", "dslr", "mirrorless", "vic-3d", "prosilica", "basler",
      "moticam", "eos", "ccd",
    ],
    excludes: ["thermal", "infrared", "phantom", "photron", "security", "prime 17w", "vicon"],
  },
  {
    id: "thermalimaging",
    label: "See heat (thermal cameras)",
    blurb: "Infrared cameras that show temperature as an image, to find hot spots and heat loss.",
    query: "see heat",
    asks: [
      "heat map", "hot spot", "hotspot", "temperature map", "thermal image", "thermal imaging",
      "thermography", "heat loss", "see heat", "infrared image", "overheat", "overheating",
      "see temperature",
    ],
    finds: [
      "flir", "thermal camera", "camera thermal", "infrared camera", "camera infrared",
      "thermal imager",
    ],
  },
  {
    id: "highspeed",
    label: "Film fast events",
    blurb: "High-speed cameras that record thousands of frames per second, for impacts, sprays and fast motion.",
    query: "film fast events",
    asks: [
      "slow motion", "high speed video", "fast event", "fast motion", "record impact", "explosion", "splash", "droplet impact", "frame rate", "fps", "high speed camera",
      "film fast",
    ],
    finds: ["phantom", "photron", "hs phantom"],
  },
  {
    id: "molecular",
    label: "Work with DNA & proteins",
    blurb: "PCR machines, gel and blot imagers, sequencers, plate readers and protein purification for molecular biology.",
    query: "work with dna and proteins",
    asks: [
      "dna", "rna", "gene", "genetic", "genome", "sequencing", "sequence", "copy dna",
      "amplify dna", "pcr", "western blot", "blot", "protein", "protein purification",
      "antibody", "assay", "elisa", "transfection", "gene editing", "crispr", "plasmid",
      "dna concentration", "absorbance", "enzyme", "biomarker", "covid test",
    ],
    finds: [
      "pcr", "qpcr", "thermal cycler", "thermo cycler", "mastercycler", "miseq", "personal genome",
      "dna gel", "gel camera", "geldoc", "chemidoc", "biospectrum", "doc-it", "typhoon", "odyssey",
      "nanodrop", "nanophotometer", "gene pulser", "electroportation", "nucleofector", "akta",
      "fraction collector", "phastsys", "microplate", "plate reader", "synergy h1", "spectramax",
      "infinite base unit", "scintillation", "gel dryer", "image station",
    ],
  },
  {
    id: "electronics",
    label: "Test electronics & signals",
    blurb: "Oscilloscopes, signal generators, analysers, power supplies and probe stations for measuring circuits and devices.",
    query: "test electronics",
    asks: [
      "voltage", "circuit", "electrical signal", "measure resistance", "resistance",
      "capacitance", "test circuit", "circuit board", "pcb", "electronics", "electronic device",
      "radio frequency", "rf", "antenna", "signal processing", "waveform", "frequency",
      "power electronics", "smart grid", "electric grid", "control system", "embedded",
      "fpga", "iv curve", "i-v", "semiconductor device", "electrical testing",
    ],
    finds: [
      "oscilloscope", "osc", "scope tek", "signal generator", "function generator",
      "pluse generator", "spectrum analyzer", "signal analyzer", "spec analyzer", "fft analyzer",
      "power supply", "source measure", "sourcemeter", "source meter", "parameter analyzer",
      "parametric", "semiconductor analyzer", "analyzer semi", "keithley", "lcr", "capacitance bridge",
      "electrometer", "high resistance meter", "data acquisition", "daq", "digitizer", "pxie",
      "crio", "dspace", "real-time target", "usrp", "rf generator", "probe stn", "station probe",
      "semiprobe", "hypotmax", "dc power analyzer", "pulse measure", "timing unit",
      "microgrid", "ultra-fast i-v", "amplifier", "tektronic", "multichannel analyzer",
    ],
    excludes: ["ultrasound amplifier", "laser oscillator"],
  },
  {
    id: "energy",
    label: "Batteries, electrochemistry & solar",
    blurb: "Battery cell production and testing, potentiostats for electrochemistry and corrosion, and solar simulators.",
    query: "batteries and solar energy",
    asks: [
      "battery", "batteries", "lithium", "lithium ion", "li-ion", "energy storage",
      "charge discharge", "fuel cell", "electrolysis", "hydrogen", "corrosion", "rust",
      "electroplating", "solar", "solar panel", "photovoltaic", "solar cell", "renewable energy",
      "supercapacitor", "electric vehicle", "electrochemistry", "electrochemical", "electrode",
    ],
    finds: [
      "battery", "pouch", "18650", "electrode notch", "roll press", "comma reverse",
      "potentiostat", "potentiostate", "bipotentiostat", "galvanostat", "interface 1000e",
      "interface 1010e", "interface potentiostat", "reference 600", "reference 3000", "ref 600",
      "pgstat", "palmsens", "versastat", "stat 8000", "electrochemical", "gamry", "sp150e",
      "solar simulator", "solar simulato", "sol 3000", "quanta-phi", "hydrogen generator",
    ],
  },
  {
    id: "inert",
    label: "Oxygen-free & vacuum work",
    blurb: "Glove boxes, anaerobic chambers, vacuum chambers and pumps for work that air or moisture would spoil.",
    query: "oxygen free work",
    asks: [
      "oxygen free", "no oxygen", "without oxygen", "air free", "airtight", "inert",
      "inert atmosphere", "moisture free", "argon", "air sensitive", "moisture sensitive",
      "vacuum", "low pressure", "outgassing", "space environment", "space simulation",
      "anaerobic",
    ],
    finds: [
      "glove box", "glovebox", "govebox", "anaerobic", "ultra high vacuum", "uhv",
      "vacuum chamber", "turbo pump", "turbopump", "turbo hipace", "turbomodlecular",
      "scroll vac", "scrollvac", "dry pump", "vacuum pump", "hicube", "pfeiffer",
      "nitrogen generator", "inert gas oven",
    ],
  },
  {
    id: "optics",
    label: "Lasers & optics",
    blurb: "Lasers, light sources, optical tables and detectors for photonics and optical experiments.",
    query: "lasers and optics",
    asks: [
      "optics", "optical", "photonics", "laser", "light source", "wavelength", "polarization",
      "interferometry", "holography", "nonlinear optics", "ultrafast", "femtosecond",
      "photodetector", "fiber optic", "beam", "pulse laser",
    ],
    finds: [
      "laser", "optical table", "optics table", "isolation table", "air isolation", "vib-isol",
      "table isolation", "optical chopper", "monochromator", "opo", "femtosecond", "galvo",
      "light source", "arc lamp", "light engine", "integrating sphe", "pifoc", "photonic force",
      "polariscope", "photomet", "pmt", "proton counting", "xenon ir light", "lamp driver",
      "rs2000", "tuned-damped", "spectroradiometer",
    ],
    // Spectrophotometers measure light too, but they belong with chemical analysis.
    excludes: ["laser cutter", "laser engraver", "laser welding", "water laser", "protolaser",
      "spectrophoto", "nanophotometer", "stectrophotometer"],
  },
  {
    id: "robotics",
    label: "Robots & automation",
    blurb: "Robot arms, autonomous vehicles, motion stages and liquid-handling robots for automating tasks.",
    query: "robots and automation",
    asks: [
      "robot", "robotic", "automate", "automation", "automated", "pick place", "robot arm",
      "self driving", "autonomous", "uav", "drone", "control system", "mechatronics", "actuator",
      "motion control", "assembly line", "industrial automation", "manipulator", "cobot",
    ],
    finds: [
      "robot", "robotic", "autonomous vehicle", "quadrotorunmanned", "servo", "linear motor",
      "motorized stage", "nanopositioner", "nanomanipulator", "micromanipulator", "driving simulat",
      "control education", "scalexio", "liquid handl", "liquid handler", "opentrons",
      "liquid dispenser", "positioning device", "positioner", "xyz slide", "velmex",
    ],
    // "position" is inside "dePOSITION"; the N-EVAP is a sample evaporator.
    excludes: ["deposition", "evap0"],
  },
  {
    id: "computing",
    label: "Computing & data storage",
    blurb: "Servers, GPU workstations and network storage for simulation, machine learning and large datasets.",
    query: "computing and data storage",
    asks: [
      "computing", "compute", "computer", "high performance computing", "hpc", "gpu",
      "simulation", "simulate", "machine learning", "deep learning", "ai",
      "artificial intelligence", "neural network", "data storage", "store data", "big data",
      "backup", "data analysis", "cluster", "supercomputer", "cfd", "finite element", "fea",
      "bioinformatics", "large dataset", "dataset", "train model",
    ],
    finds: [
      "server", "poweredge", "terastation", "terrastation", "synology", "nas", "raid array",
      "power vault", "xeon", "threadripper", "deep learning", "lambda workstation",
      "silicon mechanics", "titan", "alienware", "precision 3680", "precision 7560",
      "workstation hp", "workstation supermicro", "hp z4", "z4 advanced imaging",
      "custom built pc", "custom built computer", "network attached", "twin2", "quote 22208r4",
      "quote 22362r2",
    ],
    // "server" is inside "ObSERVER"; "Titan" matches the cut-off "…made of tita".
    excludes: ["observer", "transducer", "heat exchanger"],
  },
  {
    id: "medical",
    label: "Medical & animal imaging",
    blurb: "Ultrasound, eye (OCT) and X-ray imaging, plus monitoring and surgical tools for medical and animal research.",
    query: "medical imaging",
    asks: [
      "medical", "medical imaging", "clinical", "patient", "sonography", "x-ray image", "eye", "eye imaging", "retina", "animal study",
      "animal research", "mice", "rat", "rodent", "preclinical", "in vivo", "anesthesia",
      "heart rate", "oxygen level", "blood pressure", "tumor", "cancer", "surgery", "scan body", "fish", "zebrafish",
      "image organ", "body imaging",
    ],
    finds: [
      "ultrasound", "oct", "retinal imager", "laparoscope", "endoscopy", "surgical microsc",
      "ziehm vision", "trilogy small animal", "pearl trilogy", "touchrad", "hifuplex", "vermon",
      "tilt table", "imaging table", "mouseox", "mousestat", "physiosuite", "somnosuite",
      "small animal", "fear conditioning", "dynamic plantar", "pressure myograph",
      "blood analyzer", "vaporizer digital low-flow", "low flow vaporizer", "aquaria", "fish housing",
      "sm animal",
    ],
  },
  {
    id: "vibration",
    label: "Vibration & sound",
    blurb: "Shakers, vibrometers, acoustic chambers and analysers for testing how things vibrate and how loud they are.",
    query: "vibration and sound",
    asks: [
      "vibrate", "vibration", "resonance", "natural frequency", "noise", "loud", "acoustic",
      "acoustics", "sound", "modal analysis", "shake test", "oscillation", "rattle", "echo",
      "hearing",
    ],
    finds: [
      "vibrometer", "vibration table", "vibrator", "model shaker", "anechoic", "sound level",
      "fft analyzer", "fft spec", "acoustic", "isolation hood",
    ],
  },
  {
    id: "labbasics",
    label: "Weigh, mix & prepare samples",
    blurb: "Balances, mixers, mills, homogenisers, evaporators, freeze dryers, pure-water systems and fume hoods.",
    query: "weigh mix and prepare samples",
    asks: [
      "weigh", "weight", "weigh sample", "mix", "mixing", "blend", "grind", "pulverize",
      "homogenize", "slurry", "paste", "di water", "deionized",
      "fumes", "toxic fumes", "chemical vapor", "keep dry", "dry storage", "evaporate solvent",
      "concentrate sample", "freeze dry", "lyophilize", "chiller", "cooling water",
      "keep equipment cool", "autoclave", "prepare sample", "sample prep", "sample preparation",
    ],
    finds: [
      "analytical balance", "top-load balance", "balance xpe", "350 balance", "speedmixer",
      "speed mixer", "centrifugal mixer", "ball mill", "attritor", "homogen", "ball mixer",
      "mixing station", "pd mixer", "extruder", "water purif", "milli-q", "milli q", "purifier",
      "fume hood", "polypropylene hood", "capttair", "desiccator", "dessicator", "drying cabinet",
      "rotary evaporator", "rotavapor", "rotovapor", "centrivap", "n-evap", "freeze drier",
      "freeze dryer", "freezerdryer", "spray dryer", "autoclave", "sterilizer", "sterilelite",
      "flask scrubber", "microwave reactor", "vortex", "chiller", "recirculating",
      "cooling sys", "cooling system", "cooling plant", "moisture meter", "carver",
    ],
    excludes: ["gas purifier", "purifier bio", "glove box", "electrode - auxilary"],
  },
];
