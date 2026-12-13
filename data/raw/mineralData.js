(function(global) {
  if (!global) {
    return;
  }

  var registry = global.mineralFacts ? Object.assign({}, global.mineralFacts) : {};

  function extend(base, extra) {
    return Object.assign({}, base, extra || {});
  }

  function register(name, info, aliases) {
    if (!name || !info) {
      return;
    }
    registry[name] = info;
    if (Array.isArray(aliases)) {
      aliases.forEach(function(alias) {
        if (alias) {
          registry[alias] = info;
        }
      });
    }
  }

  // Shared templates
  var quartzBase = {
    formula: "SiO₂",
    hardness: "7",
    streak: "White",
    family: "Silicate • Quartz",
    silicateType: "Tectosilicate (framework silicate)",
    crystalSystem: "Hexagonal (trigonal)",
    polymorphs: "Cristobalite, tridymite, coesite, stishovite",
    cleavage: "None; conchoidal fracture",
    specificGravity: "2.65",
    uses: "Gem & lapidary, common rock-forming mineral"
  };

  function quartzVar(description, extra) {
    return extend(quartzBase, extend({ notes: description + " Defines Mohs hardness 7." }, extra));
  }

  var gypsumBase = {
    formula: "CaSO₄·2H₂O",
    hardness: "2",
    streak: "White",
    family: "Sulfate • Gypsum group",
    crystalSystem: "Monoclinic",
    polymorphs: "Anhydrite (CaSO₄), bassanite (CaSO₄·0.5H₂O)",
    cleavage: "Perfect {010}; distinct {100}/{011} (66°/114°)",
    specificGravity: "2.30",
    uses: "Plaster, drywall, carvings"
  };

  function gypsumVar(description, extra) {
    return extend(gypsumBase, extend({ notes: description + " Defines Mohs hardness 2." }, extra));
  }

  var feldsparBase = {
    hardness: "6-6.5",
    streak: "White",
    family: "Silicate • Feldspar",
    silicateType: "Tectosilicate (framework silicate)",
    cleavage: "Two directions at ~90° (prismatic)",
    specificGravity: "2.55-2.70",
    uses: "Ceramics, glass manufacturing"
  };

  function feldsparVar(formula, description, extra) {
    return extend(feldsparBase, extend({ formula: formula, notes: description }, extra));
  }

  var micaBase = {
    hardness: "2-3",
    streak: "White",
    family: "Silicate • Mica",
    silicateType: "Phyllosilicate (sheet silicate)",
    crystalSystem: "Monoclinic",
    polymorphs: "Polymorphic 2M/1M stacking variants",
    cleavage: "Perfect basal {001}",
    specificGravity: "≈2.8",
    uses: "Electrical insulators, fillers",
    notes: "Excellent basal cleavage into thin flexible sheets."
  };

  var amphiboleBase = {
    hardness: "5-6",
    streak: "White to colorless",
    family: "Silicate • Amphibole",
    silicateType: "Inosilicate (double-chain silicate)",
    crystalSystem: "Monoclinic",
    cleavage: "Two directions at 56° & 124°",
    specificGravity: "3.0-3.3",
    uses: "Common metamorphic mineral"
  };

  var pyroxeneBase = {
    hardness: "5-6",
    streak: "Pale gray",
    family: "Silicate • Pyroxene",
    silicateType: "Inosilicate (single-chain silicate)",
    crystalSystem: "Monoclinic",
    cleavage: "Two directions at ~87° & 93°",
    specificGravity: "3.2-3.5",
    uses: "Major ferromagnesian mineral in mafic rocks"
  };

  // Quartz variants & chalcedony family
  register("Rock Crystal", quartzVar("Colorless, transparent quartz prized for clarity."));
  register("Amethyst", quartzVar("Purple quartz colored by trace iron and natural irradiation.", { uses: "Gemstone" }));
  register("Citrine", quartzVar("Golden to orange quartz, frequently heat-treated amethyst.", { uses: "Gemstone" }));
  register("Smoky Quartz", quartzVar("Brown to gray quartz darkened by irradiation."));
  register("Rose Quartz", quartzVar("Pink quartz colored by titanium, iron, or manganese inclusions."));
  register("Milky Quartz", quartzVar("Opaque white quartz containing numerous fluid inclusions."));
  register("Agate", quartzVar("Banded chalcedony filling cavities with concentric layers."));
  register("Chalcedony", quartzVar("Cryptocrystalline quartz with fibrous microstructure."));
  register("Jasper", quartzVar("Opaque, iron-rich chalcedony with red to brown patterns."));
  register("Aventurine", quartzVar("Quartz containing reflective inclusions (commonly fuchsite) giving aventurescence."));
  register("Tiger's Eye", quartzVar("Quartz pseudomorph after crocidolite; chatoyant golden bands."), ["Tiger's eye"]);

  // Gypsum varieties
  register("Alabaster", gypsumVar("Fine-grained massive gypsum used for carving."));
  register("Satin Spar", gypsumVar("Fibrous gypsum showing silky chatoyancy."));
  register("Selenite", gypsumVar("Transparent gypsum crystals; may form swallowtail twins."));

  // Feldspar family
  register("Albite", feldsparVar("NaAlSi₃O₈", "Sodium-rich plagioclase feldspar common in granites.", {
    crystalSystem: "Triclinic",
    specificGravity: "2.62"
  }));
  register("Orthoclase", feldsparVar("KAlSi₃O₈", "Potassium feldspar; Carlsbad twinning is diagnostic. Defines Mohs hardness 6.", {
    crystalSystem: "Monoclinic",
    specificGravity: "2.56"
  }));
  register("Amazonite", feldsparVar("KAlSi₃O₈", "Green variety of microcline feldspar colored by trace lead.", {
    crystalSystem: "Triclinic",
    specificGravity: "2.56"
  }));
  register("Labradorite", feldsparVar("(Ca,Na)(Al,Si)₄O₈", "Intermediate plagioclase displaying labradorescence.", {
    crystalSystem: "Triclinic",
    specificGravity: "2.70"
  }));

  // Amphiboles & pyroxenes
  register("Actinolite", extend(amphiboleBase, {
    formula: "Ca₂(Mg,Fe)₅Si₈O₂₂(OH)₂",
    notes: "Green amphibole typical of greenschist-facies rocks; fibrous forms are asbestos.",
    uses: "Metamorphic indicator",
    specificGravity: "3.0-3.2"
  }));
  register("Hornblende", extend(amphiboleBase, {
    formula: "Complex Ca₂(Mg,Fe,Al)₅(Al,Si)₈O₂₂(OH)₂",
    notes: "Dark amphibole with cleavages intersecting at 56° & 124°.",
    specificGravity: "3.2-3.4"
  }));
  register("Tremolite", extend(amphiboleBase, {
    formula: "Ca₂Mg₅Si₈O₂₂(OH)₂",
    notes: "White to pale green amphibole from dolomitic marbles; fibrous forms are regulated asbestos minerals.",
    specificGravity: "3.0"
  }));
  register("Augite", extend(pyroxeneBase, {
    formula: "(Ca,Na)(Mg,Fe,Al)(Si,Al)₂O₆",
    notes: "Dark pyroxene in basalts and gabbros; crystals show 87°/93° cleavages.",
    specificGravity: "3.3-3.5"
  }));
  register("Spodumene", extend(pyroxeneBase, {
    formula: "LiAlSi₂O₆",
    hardness: "6.5-7",
    uses: "Major lithium ore; gem varieties kunzite & hiddenite",
    polymorphs: "β-spodumene (high-temperature polymorph)",
    notes: "Occurs in lithium-rich pegmatites; shows perfect prismatic cleavage.",
    specificGravity: "3.2"
  }));

  // Micas & sheet silicates
  register("Muscovite", extend(micaBase, {
    formula: "KAl₂(AlSi₃O₁₀)(OH)₂",
    uses: "Electrical insulation, heat-resistant windows",
    specificGravity: "2.76-2.88"
  }));
  register("Biotite", extend(micaBase, {
    formula: "K(Mg,Fe)₃AlSi₃O₁₀(F,OH)₂",
    notes: "Dark mica rich in Fe and Mg; common in granitic & metamorphic rocks.",
    specificGravity: "3.0-3.3"
  }));
  register("Lepidolite", extend(micaBase, {
    formula: "K(Li,Al)₃(Si,Al)₄O₁₀(F,OH)₂",
    uses: "Lithium ore & ornamental slabs",
    notes: "Lilac mica from rare-element pegmatites.",
    specificGravity: "2.8-2.9"
  }));
  register("Kaolinite", {
    formula: "Al₂Si₂O₅(OH)₄",
    hardness: "2-2.5",
    streak: "White",
    family: "Silicate • Clay mineral",
    silicateType: "Phyllosilicate (sheet silicate)",
    uses: "Ceramics, paper coating",
    crystalSystem: "Triclinic",
    polymorphs: "Dickite, nacrite, halloysite",
    cleavage: "Perfect basal {001} (micaceous)",
    notes: "Soft earthy clay produced by weathering of feldspars.",
    specificGravity: "2.60"
  });
  register("Talc", {
    formula: "Mg₃Si₄O₁₀(OH)₂",
    hardness: "1",
    streak: "White",
    family: "Silicate • Phyllosilicate",
    silicateType: "Phyllosilicate (sheet silicate)",
    uses: "Talcum powder, ceramics",
    crystalSystem: "Triclinic",
    polymorphs: "Pyrophyllite (Al-analogue)",
    cleavage: "Perfect basal {001}",
    notes: "Softest mineral on the Mohs scale; greasy feel. Defines Mohs hardness 1.",
    specificGravity: "2.70-2.80"
  });
  register("Chrysocolla", {
    formula: "(Cu,Al)₂H₂Si₂O₅(OH)₄·nH₂O",
    hardness: "2-4",
    streak: "Light blue-green",
    family: "Silicate • Hydrated copper phyllosilicate",
    silicateType: "Phyllosilicate (sheet silicate)",
    uses: "Minor copper ore, decorative stone",
    crystalSystem: "Amorphous",
    cleavage: "None; conchoidal fracture",
    notes: "Botryoidal blue-green masses lining oxidation zones of copper deposits.",
    specificGravity: "2.0-2.4"
  });
  register("Prehnite", {
    formula: "Ca₂Al(AlSi₃O₁₀)(OH)₂",
    hardness: "6-6.5",
    streak: "White",
    family: "Silicate • Phyllosilicate",
    silicateType: "Phyllosilicate (sheet silicate)",
    uses: "Collector mineral, tumbled stone",
    crystalSystem: "Orthorhombic",
    cleavage: "Distinct {010}; poor {110}",
    notes: "Pastel green botryoidal aggregates lining basaltic cavities.",
    specificGravity: "2.90-3.10"
  });
  register("Apophyllite", {
    formula: "KCa₄Si₈O₂₀(F,OH)·8H₂O",
    hardness: "4.5-5",
    streak: "White",
    family: "Silicate • Phyllosilicate",
    silicateType: "Phyllosilicate (sheet silicate)",
    uses: "Collector mineral",
    crystalSystem: "Tetragonal",
    cleavage: "Perfect basal {001}; poor prismatic",
    notes: "Pyramidal tabular crystals with pearly cleavage; common in basalt geodes.",
    specificGravity: "2.3"
  });

  // Nesosilicates & sorosilicates
  register("Olivine", {
    formula: "(Mg,Fe)₂SiO₄",
    hardness: "6.5-7",
    streak: "Colorless",
    family: "Silicate • Nesosilicate",
    silicateType: "Nesosilicate (isolated tetrahedra)",
    uses: "Refractory sand; gem variety peridot",
    crystalSystem: "Orthorhombic",
    polymorphs: "Wadsleyite, ringwoodite (high-pressure polymorphs)",
    cleavage: "Poor {010} and {100}; conchoidal fracture common",
    notes: "Occurs in mafic and ultramafic rocks; weathers quickly at surface.",
    specificGravity: "3.27-3.37"
  });
  register("Zircon", {
    formula: "ZrSiO₄",
    hardness: "7-7.5",
    streak: "White",
    family: "Silicate • Nesosilicate",
    silicateType: "Nesosilicate (isolated tetrahedra)",
    crystalSystem: "Tetragonal",
    uses: "U-Pb geochronology, refractory ceramics",
    notes: "High-density crystals resistant to weathering; common detrital grain.",
    polymorphs: "Reidite (high-pressure)",
    cleavage: "Poor {110}; brittle fracture",
    specificGravity: "4.60-4.70"
  });
  register("Topaz", {
    formula: "Al₂SiO₄(F,OH)₂",
    hardness: "8",
    streak: "Colorless",
    family: "Silicate • Nesosilicate",
    silicateType: "Nesosilicate (isolated tetrahedra)",
    uses: "Gemstone, abrasives",
    crystalSystem: "Orthorhombic",
    cleavage: "Perfect basal {001}; poor {110}",
    notes: "Prismatic orthorhombic crystals with perfect basal cleavage. Defines Mohs hardness 8.",
    specificGravity: "3.40-3.60"
  });
  register("Almandine", {
    formula: "Fe₃Al₂(SiO₄)₃",
    hardness: "7-7.5",
    streak: "White",
    family: "Silicate • Garnet group",
    silicateType: "Nesosilicate (isolated tetrahedra)",
    uses: "Abrasive garnet sand, gemstone",
    crystalSystem: "Isometric",
    cleavage: "None; conchoidal to uneven fracture",
    notes: "Deep red garnet common in mica schists.",
    specificGravity: "4.10-4.30"
  });
  register("Grossular", {
    formula: "Ca₃Al₂(SiO₄)₃",
    hardness: "6.5-7.5",
    streak: "White",
    family: "Silicate • Garnet group",
    silicateType: "Nesosilicate (isolated tetrahedra)",
    uses: "Gem varieties (tsavorite, hessonite)",
    crystalSystem: "Isometric",
    cleavage: "None; conchoidal to uneven fracture",
    notes: "Forms dodecahedra in skarns and metamorphosed limestones.",
    specificGravity: "3.57-3.70"
  });
  register("Staurolite", {
    formula: "(Fe,Mg)₂Al₉Si₄O₂₃(OH)",
    hardness: "7-7.5",
    streak: "White",
    family: "Silicate • Nesosilicate",
    silicateType: "Nesosilicate (isolated tetrahedra)",
    uses: "Metamorphic index mineral",
    crystalSystem: "Monoclinic",
    cleavage: "Poor {010}; parting on {100}",
    notes: "Iconic cruciform twins nicknamed 'fairy crosses'.",
    specificGravity: "3.74"
  });
  register("Kyanite", {
    formula: "Al₂SiO₅",
    hardness: "4.5 parallel / 6.5 perpendicular",
    streak: "White",
    family: "Silicate • Nesosilicate",
    silicateType: "Nesosilicate (isolated tetrahedra)",
    uses: "Refractory ceramics, metamorphic indicator",
    crystalSystem: "Triclinic",
    polymorphs: "Andalusite, sillimanite",
    cleavage: "Perfect {100}; good {010}; poor {001}",
    notes: "Blue bladed crystals with strongly anisotropic hardness.",
    specificGravity: "3.53-3.67"
  });
  register("Epidote", {
    formula: "Ca₂(Al,Fe)₃(SiO₄)₃(OH)",
    hardness: "6-7",
    streak: "Colorless",
    family: "Silicate • Sorosilicate",
    silicateType: "Sorosilicate (paired tetrahedra)",
    uses: "Metamorphic indicator, collector mineral",
    crystalSystem: "Monoclinic",
    polymorphs: "Clinozoisite, zoisite",
    cleavage: "Perfect {001}; poor {100}",
    notes: "Pistachio-green prismatic crystals in hydrothermal veins.",
    specificGravity: "3.3-3.5"
  });
  register("Dioptase", {
    formula: "Cu₆Si₆O₁₈·6H₂O",
    hardness: "5",
    streak: "Green",
    family: "Silicate • Cyclosilicate",
    silicateType: "Cyclosilicate (ring silicate)",
    uses: "Collector mineral",
    crystalSystem: "Trigonal",
    cleavage: "Perfect {10-11}; brittle fracture",
    notes: "Emerald-green crystals from arid copper oxidation zones.",
    specificGravity: "3.28-3.35"
  });
  register("Tourmaline", {
    formula: "(Na,Ca)(Mg,Fe,Li,Al)₃Al₆(BO₃)₃Si₆O₁₈(OH)₄",
    hardness: "7-7.5",
    streak: "White",
    family: "Silicate • Tourmaline group",
    silicateType: "Cyclosilicate (ring silicate)",
    uses: "Gemstone, piezoelectric devices",
    crystalSystem: "Trigonal",
    cleavage: "Poor {1011}; uneven fracture",
    notes: "Strongly pleochroic prisms with triangular cross-sections.",
    specificGravity: "3.0-3.3"
  });
  register("Beryl", {
    formula: "Be₃Al₂Si₆O₁₈",
    hardness: "7.5-8",
    streak: "White",
    family: "Silicate • Beryl group",
    silicateType: "Cyclosilicate (ring silicate)",
    uses: "Gem varieties (emerald, aquamarine) and beryllium ore",
    crystalSystem: "Hexagonal",
    cleavage: "Poor basal {0001}; indistinct {1010}",
    notes: "Hexagonal prisms with channel inclusions hosting water or alkalis.",
    specificGravity: "2.70-2.80"
  });
  register("Spodumene", registry["Spodumene"], ["Kunzite", "Hiddenite"]);

  register("Wollastonite", {
    formula: "CaSiO₃",
    hardness: "4.5-5",
    streak: "White",
    family: "Silicate • Inosilicate",
    silicateType: "Inosilicate (single-chain silicate)",
    uses: "Ceramics, plastics reinforcement",
    crystalSystem: "Triclinic",
    polymorphs: "Parawollastonite, pseudowollastonite (high-temperature)",
    cleavage: "Perfect {100}; good {001}",
    notes: "Occurs in skarns formed by contact metamorphism of limestones.",
    specificGravity: "2.85-2.95"
  });
  register("Actinolite", registry["Actinolite"], ["Nephrite"]);

  // Carbonates
  register("Calcite", {
    formula: "CaCO₃",
    hardness: "3",
    streak: "White",
    family: "Carbonate mineral",
    uses: "Cement, lime, optics",
    crystalSystem: "Trigonal",
    polymorphs: "Aragonite, vaterite",
    cleavage: "Perfect rhombohedral (3 directions at 75°)",
    notes: "Displays rhombohedral cleavage and strong double refraction. Effervesces vigorously with cold dilute HCl. Defines Mohs hardness 3.",
    specificGravity: "2.71"
  });
  register("Aragonite", {
    formula: "CaCO₃",
    hardness: "3.5-4",
    streak: "White",
    family: "Carbonate mineral",
    uses: "Aquarium supplements, biomineral component",
    crystalSystem: "Orthorhombic",
    polymorphs: "Calcite, vaterite",
    cleavage: "Distinct {010}; poor {110/{021}}",
    notes: "Orthorhombic polymorph of calcite; forms acicular or twinned crystals. Effervesces readily with dilute HCl.",
    specificGravity: "2.94"
  });
  register("Dolomite", {
    formula: "CaMg(CO₃)₂",
    hardness: "3.5-4",
    streak: "White",
    family: "Carbonate mineral",
    uses: "Aggregate, magnesium source",
    crystalSystem: "Trigonal",
    cleavage: "Perfect rhombohedral (3 directions)",
    notes: "Rhombohedra often curved; reacts weakly with cold dilute HCl but briskly when powdered or warmed.",
    specificGravity: "2.85-2.89"
  });
  register("Magnesite", {
    formula: "MgCO₃",
    hardness: "3.5-4.5",
    streak: "White",
    family: "Carbonate mineral",
    uses: "Magnesium ore, refractory bricks",
    crystalSystem: "Trigonal",
    cleavage: "Perfect rhombohedral (3 directions)",
    notes: "Occurs in altered ultramafic rocks and sedimentary deposits; effervesces slowly in warm dilute HCl.",
    specificGravity: "3.00-3.12"
  });
  register("Rhodochrosite", {
    formula: "MnCO₃",
    hardness: "3.5-4",
    streak: "White",
    family: "Carbonate mineral",
    uses: "Gemstone; manganese ore",
    crystalSystem: "Trigonal",
    cleavage: "Perfect rhombohedral (3 directions)",
    notes: "Pink to red banded layers in hydrothermal veins; effervesces in warm dilute HCl.",
    specificGravity: "3.50-3.70"
  });
  register("Rhodonite", {
    formula: "MnSiO₃",
    hardness: "5.5-6.5",
    streak: "White",
    family: "Silicate • Inosilicate",
    silicateType: "Inosilicate (single-chain silicate)",
    uses: "Gemstone, manganese indicator",
    crystalSystem: "Triclinic",
    cleavage: "Perfect {110}; good {001}",
    notes: "Pink manganese silicate often veined with black manganese oxides.",
    specificGravity: "3.55-3.76"
  });
  register("Malachite", {
    formula: "Cu₂CO₃(OH)₂",
    hardness: "3.5-4",
    streak: "Light green",
    family: "Carbonate mineral",
    uses: "Copper ore, ornamental carvings",
    crystalSystem: "Monoclinic",
    cleavage: "Perfect {201}; fair {010}",
    notes: "Banded botryoidal masses with vibrant green color; effervesces with warm dilute HCl releasing CO₂.",
    specificGravity: "3.90-4.05"
  });
  register("Azurite", {
    formula: "Cu₃(CO₃)₂(OH)₂",
    hardness: "3.5-4",
    streak: "Light blue",
    family: "Carbonate mineral",
    uses: "Copper ore, blue pigment",
    crystalSystem: "Monoclinic",
    cleavage: "Perfect {011}; fair {100}",
    notes: "Deep azure crystals often altering to malachite; effervesces readily with warm dilute HCl.",
    specificGravity: "3.77-3.89"
  });
  register("Siderite", {
    formula: "FeCO₃",
    hardness: "3.5-4.5",
    streak: "White",
    family: "Carbonate mineral",
    uses: "Iron ore",
    crystalSystem: "Trigonal",
    cleavage: "Perfect rhombohedral (3 directions)",
    notes: "Brown rhombohedra in sedimentary iron formations and veins; effervesces slowly in warm dilute HCl.",
    specificGravity: "3.90-4.00"
  });

  // Phosphates & related
  register("Apatite", {
    formula: "Ca₅(PO₄)₃(F,Cl,OH)",
    hardness: "5",
    streak: "White",
    family: "Phosphate mineral",
    uses: "Phosphate fertilizer feedstock",
    crystalSystem: "Hexagonal",
    cleavage: "Poor basal {0001}; indistinct {10-10}",
    notes: "Defines Mohs hardness 5; occurs in igneous and sedimentary rocks.",
    specificGravity: "3.1-3.2"
  });
  register("Fluorapatite", extend(registry["Apatite"], {
    formula: "Ca₅(PO₄)₃F",
    notes: "Fluorine-dominant apatite; principal natural source of fluorine."
  }));
  register("Turquoise", {
    formula: "CuAl₆(PO₄)₄(OH)₈·4H₂O",
    hardness: "5-6",
    streak: "Bluish white",
    family: "Phosphate mineral",
    uses: "Gemstone; indicator of copper deposits",
    crystalSystem: "Triclinic",
    cleavage: "Poor; typically conchoidal fracture",
    notes: "Blue to green nodules in arid-region copper deposits.",
    specificGravity: "2.6-2.9"
  });
  register("Pyromorphite", {
    formula: "Pb₅(PO₄)₃Cl",
    hardness: "3.5-4",
    streak: "White",
    family: "Phosphate mineral",
    uses: "Secondary lead ore",
    crystalSystem: "Hexagonal",
    cleavage: "Poor {10-11}",
    notes: "Bright green barrel-shaped crystals from oxidized lead veins.",
    specificGravity: "6.8-7.1"
  });
  register("Vanadinite", {
    formula: "Pb₅(VO₄)₃Cl",
    hardness: "3-4",
    streak: "Yellowish brown",
    family: "Vanadate mineral",
    uses: "Vanadium and lead ore",
    crystalSystem: "Hexagonal",
    cleavage: "Poor {10-11}; brittle fracture",
    notes: "Hexagonal prisms with brilliant luster in arid, oxidized lead deposits.",
    specificGravity: "6.7-7.2"
  });
  register("Ulexite", {
    formula: "NaCaB₅O₉·8H₂O",
    hardness: "2.5",
    streak: "White",
    family: "Borate mineral",
    uses: "Boron source; 'TV rock' fiber-optic effect",
    crystalSystem: "Triclinic",
    cleavage: "Perfect {010}; good {100}",
    notes: "Silky fibrous bundles that transmit images along fibers.",
    specificGravity: "1.95"
  });
  register("Stilbite", {
    formula: "NaCa₄(Si₂₇Al₉)O₇₂·28H₂O",
    hardness: "3.5-4",
    streak: "White",
    family: "Silicate • Zeolite",
    silicateType: "Tectosilicate (framework silicate)",
    uses: "Zeolite collector mineral",
    crystalSystem: "Monoclinic",
    cleavage: "Perfect {010}; good {101}",
    notes: "Radiating sheaves with pearly luster in basalt vesicles.",
    specificGravity: "2.1-2.2"
  });

  // Sulfates & halides
  register("Barite", {
    formula: "BaSO₄",
    hardness: "3-3.5",
    streak: "White",
    family: "Sulfate mineral",
    uses: "Drilling mud weighting agent",
    crystalSystem: "Orthorhombic",
    cleavage: "Perfect {010}; good {001} and {210}",
    notes: "High specific gravity; tabular crystals form 'desert roses'.",
    specificGravity: "4.3-4.6"
  });
  register("Celestite", {
    formula: "SrSO₄",
    hardness: "3-3.5",
    streak: "White",
    family: "Sulfate mineral",
    uses: "Strontium source (fireworks)",
    crystalSystem: "Orthorhombic",
    cleavage: "Perfect {110}; good {211}",
    notes: "Sky-blue tabular crystals in sedimentary cavities.",
    specificGravity: "3.9"
  });
  register("Halite", {
    formula: "NaCl",
    hardness: "2-2.5",
    streak: "White",
    family: "Halide mineral",
    uses: "Table salt, de-icing",
    crystalSystem: "Isometric (cubic)",
    cleavage: "Perfect cubic (3 directions at 90°)",
    notes: "Cubic crystals with salty taste; evaporite mineral.",
    specificGravity: "2.17"
  });
  register("Fluorite", {
    formula: "CaF₂",
    hardness: "4",
    streak: "White",
    family: "Halide mineral",
    uses: "Metallurgical flux, hydrofluoric acid source",
    crystalSystem: "Isometric",
    cleavage: "Perfect octahedral (4 directions)",
    notes: "Cubic crystals with four perfect cleavages; often fluorescent. Defines Mohs hardness 4.",
    specificGravity: "3.18"
  });

  // Native elements
  register("Copper", {
    formula: "Cu",
    hardness: "2.5-3",
    streak: "Copper red",
    family: "Native element",
    uses: "Electrical wiring, alloys",
    crystalSystem: "Isometric",
    cleavage: "None; hackly fracture",
    notes: "Forms branching masses and wires; oxidizes to green patina.",
    specificGravity: "8.96"
  });
  register("Silver", {
    formula: "Ag",
    hardness: "2.5-3",
    streak: "Silver white",
    family: "Native element",
    uses: "Precious metal, electronics",
    crystalSystem: "Isometric",
    cleavage: "None; hackly fracture",
    notes: "Occurs as wires, plates, or dendrites in hydrothermal veins.",
    specificGravity: "10.5"
  });
  register("Gold", {
    formula: "Au",
    hardness: "2.5-3",
    streak: "Golden yellow",
    family: "Native element",
    uses: "Precious metal, investment",
    crystalSystem: "Isometric",
    cleavage: "None; hackly fracture",
    notes: "Dense, malleable metal found in placer deposits and quartz veins.",
    specificGravity: "19.3"
  });
  register("Corundum", {
    formula: "Al₂O₃",
    hardness: "9",
    streak: "White",
    family: "Oxide mineral",
    uses: "Gem varieties (ruby, sapphire), abrasive",
    crystalSystem: "Trigonal",
    cleavage: "No true cleavage; basal parting on {0001} and {10-11}",
    notes: "Second hardest natural mineral; hexagonal barrel-shaped crystals. Defines Mohs hardness 9.",
    specificGravity: "3.97-4.05"
  });
  register("Sulfur", {
    formula: "S",
    hardness: "1.5-2.5",
    streak: "White",
    family: "Native element",
    uses: "Sulfuric acid, fertilizers",
    crystalSystem: "Orthorhombic",
    polymorphs: "Monoclinic sulfur, plastic sulfur",
    cleavage: "Poor on {001} and {010}",
    notes: "Bright yellow brittle crystals associated with volcanic and evaporite settings.",
    specificGravity: "2.05"
  });
  register("Graphite", {
    formula: "C",
    hardness: "1-2",
    streak: "Gray",
    family: "Native element",
    uses: "Pencils, lubricants, electrodes",
    crystalSystem: "Hexagonal",
    polymorphs: "Diamond (high-pressure polymorph)",
    cleavage: "Perfect basal {0001}",
    notes: "Greasy feel; excellent electrical conductor.",
    specificGravity: "2.1-2.3"
  });
  register("Diamond", {
    formula: "C",
    hardness: "10",
    streak: "None",
    family: "Native element",
    uses: "Gemstone, cutting tools",
    crystalSystem: "Isometric",
    polymorphs: "Graphite, lonsdaleite",
    cleavage: "Perfect octahedral {111}",
    notes: "Cubic carbon structure with highest natural hardness. Defines Mohs hardness 10.",
    specificGravity: "3.52"
  });

  // Oxides & hydroxides
  register("Hematite", {
    formula: "Fe₂O₃",
    hardness: "5-6.5",
    streak: "Reddish brown",
    family: "Oxide mineral",
    uses: "Major iron ore, pigment",
    crystalSystem: "Trigonal",
    cleavage: "None; parting on {0001}",
    notes: "Steel-gray metallic to earthy red forms.",
    specificGravity: "5.2-5.3"
  });
  register("Magnetite", {
    formula: "Fe₃O₄",
    hardness: "5.5-6.5",
    streak: "Black",
    family: "Oxide mineral",
    uses: "Iron ore, magnetic applications",
    crystalSystem: "Isometric",
    cleavage: "None; uneven fracture",
    notes: "Strongly magnetic spinel common in igneous and metamorphic rocks.",
    specificGravity: "5.15-5.18"
  });
  register("Goethite", {
    formula: "FeO(OH)",
    hardness: "5-5.5",
    streak: "Brownish yellow",
    family: "Oxide/hydroxide mineral",
    uses: "Iron ore",
    crystalSystem: "Orthorhombic",
    polymorphs: "Lepidocrocite, akaganeite",
    cleavage: "Perfect {010}; distinct {110}",
    notes: "Brown acicular crystals and massive forms; major weathering product of iron minerals.",
    specificGravity: "3.9-4.4"
  });
  register("Limonite", {
    formula: "(FeO(OH))·nH₂O",
    hardness: "4-5.5",
    streak: "Yellowish brown",
    family: "Oxide/hydroxide mixture",
    uses: "Iron ore, pigment",
    crystalSystem: "Amorphous",
    cleavage: "None; earthy fracture",
    notes: "Amorphous aggregate of hydrated iron oxides; forms goethite-rich bog iron.",
    specificGravity: "3.3-3.9"
  });
  register("Sodalite", {
    formula: "Na₈(Al₆Si₆O₂₄)Cl₂",
    hardness: "5.5-6",
    streak: "White",
    family: "Silicate • Feldspathoid",
    silicateType: "Tectosilicate (framework silicate)",
    uses: "Decorative stone; fluoresces orange",
    crystalSystem: "Isometric",
    cleavage: "Poor {110}; commonly conchoidal fracture",
    notes: "Royal blue feldspathoid from silica-poor igneous rocks.",
    specificGravity: "2.2-2.3"
  });
  register("Rutile", {
    formula: "TiO₂",
    hardness: "6-6.5",
    streak: "Pale brown",
    family: "Oxide mineral",
    uses: "Titanium dioxide pigment feedstock",
    crystalSystem: "Tetragonal",
    polymorphs: "Anatase, brookite",
    cleavage: "Distinct {110}; {101}",
    notes: "High-relief tetragonal crystals often included in quartz.",
    specificGravity: "4.2-4.3"
  });
  register("Zincite", {
    formula: "ZnO",
    hardness: "4",
    streak: "Yellowish orange",
    family: "Oxide mineral",
    uses: "Minor zinc ore; fluorescent collector mineral",
    crystalSystem: "Hexagonal",
    polymorphs: "Wurtzite (cubic polymorph rare)",
    cleavage: "Perfect basal {0001}; poor {10-10}",
    notes: "Bright red crystals typically associated with franklinite and willemite.",
    specificGravity: "5.55-5.70"
  });
  register("Willemite", {
    formula: "Zn₂SiO₄",
    hardness: "5.5",
    streak: "White",
    family: "Silicate • Nesosilicate",
    silicateType: "Nesosilicate (isolated tetrahedra)",
    uses: "Zinc ore, strong green fluorescence",
    crystalSystem: "Trigonal",
    cleavage: "Poor {10-10}; distinct {0001}",
    notes: "Hexagonal crystals from Franklin, New Jersey zinc deposits.",
    specificGravity: "3.9-4.2"
  });
  register("Pyrolusite", {
    formula: "MnO₂",
    hardness: "2-2.5",
    streak: "Black",
    family: "Oxide mineral",
    uses: "Principal manganese ore",
    crystalSystem: "Tetragonal",
    polymorphs: "Ramsdellite, hollandite",
    cleavage: "Perfect {110}",
    notes: "Black dendritic coatings and fibrous masses; soft metallic luster.",
    specificGravity: "4.7-5.1"
  });

  // Sulfides & related
  register("Pyrite", {
    formula: "FeS₂",
    hardness: "6-6.5",
    streak: "Greenish black",
    family: "Sulfide mineral",
    uses: "Sulfuric acid feedstock, collector cubes",
    crystalSystem: "Isometric",
    polymorphs: "Marcasite (orthorhombic polymorph)",
    cleavage: "Poor {001}; indistinct cubic parting",
    notes: "Brassy-yellow crystals forming cubes, pyritohedra, and framboids.",
    specificGravity: "4.9-5.2"
  });
  register("Chalcopyrite", {
    formula: "CuFeS₂",
    hardness: "3.5-4",
    streak: "Dark greenish black",
    family: "Sulfide mineral",
    uses: "Primary copper ore",
    crystalSystem: "Tetragonal",
    cleavage: "Poor {112}; uneven fracture",
    notes: "Brassy tetragonal crystals with striated faces; iridescent tarnish common.",
    specificGravity: "4.1-4.3"
  });
  register("Bornite", {
    formula: "Cu₅FeS₄",
    hardness: "3",
    streak: "Gray-black",
    family: "Sulfide mineral",
    uses: "Copper ore",
    crystalSystem: "Orthorhombic (pseudo-isometric)",
    cleavage: "Poor; conchoidal fracture",
    notes: "Known as 'peacock ore' for vivid iridescent tarnish colors.",
    specificGravity: "4.9-5.1"
  });
  register("Galena", {
    formula: "PbS",
    hardness: "2.5",
    streak: "Lead gray",
    family: "Sulfide mineral",
    uses: "Primary lead ore (and silver byproduct)",
    crystalSystem: "Isometric",
    cleavage: "Perfect cubic (3 directions at 90°)",
    notes: "Very dense cubes with perfect cleavage.",
    specificGravity: "7.4-7.6"
  });
  register("Sphalerite", {
    formula: "ZnS",
    hardness: "3.5-4",
    streak: "White to brown",
    family: "Sulfide mineral",
    uses: "Main zinc ore",
    crystalSystem: "Isometric",
    polymorphs: "Wurtzite (hexagonal polymorph)",
    cleavage: "Perfect dodecahedral (6 directions)",
    notes: "Resinous to adamantine luster; many specimens fluoresce orange.",
    specificGravity: "3.9-4.1"
  });
  register("Stibnite", {
    formula: "Sb₂S₃",
    hardness: "2",
    streak: "Lead gray",
    family: "Sulfide mineral",
    uses: "Primary antimony ore",
    crystalSystem: "Orthorhombic",
    cleavage: "Perfect {010}; good {100}",
    notes: "Long metallic needles often arranged in sprays.",
    specificGravity: "4.6"
  });

  // Others / special cases
  register("Opal", {
    formula: "SiO₂·nH₂O",
    hardness: "5.5-6.5",
    streak: "White",
    family: "Mineraloid",
    uses: "Gemstone",
    crystalSystem: "Amorphous",
    cleavage: "None; conchoidal fracture",
    notes: "Amorphous hydrated silica; precious opal shows play-of-color.",
    specificGravity: "1.9-2.2"
  });

  global.mineralFacts = registry;

  // Canonical mineral image counts + practice list (previously hard-coded in
  // main.js). Exported here so the shared practice catalog/engine and the new
  // Custom and Follow-Up modes have a single source of truth. Additive only — does
  // not affect mineralFacts. Keep `mineralList` as the authoritative "what to
  // show" order (note: it intentionally omits some minerals present in the
  // counts map, e.g. Apatite).
  if (!global.mineralCounts) {
    global.mineralCounts = {
      Actinolite: 209,
      Agate: 148,
      Alabaster: 24,
      Albite: 150,
      Almandine: 150,
      Amazonite: 149,
      Amethyst: 148,
      Apatite: 155,
      Apophyllite: 583,
      Aragonite: 424,
      Augite: 192,
      Aventurine: 40,
      Azurite: 585,
      Barite: 586,
      Beryl: 590,
      Biotite: 173,
      Bornite: 176,
      Calcite: 148,
      Celestite: 150,
      Chalcedony: 147,
      Chalcopyrite: 391,
      Chrysocolla: 150,
      Citrine: 148,
      Copper: 556,
      Corundum: 595,
      Diamond: 594,
      Dioptase: 150,
      Dolomite: 331,
      Epidote: 525,
      Fluorapatite: 150,
      Fluorite: 322,
      Galena: 255,
      Goethite: 334,
      Gold: 585,
      Graphite: 172,
      Grossular: 150,
      Halite: 223,
      Hematite: 415,
      Hornblende: 180,
      Jasper: 150,
      Kaolinite: 160,
      Kyanite: 273,
      Labradorite: 151,
      Lepidolite: 238,
      Limonite: 235,
      Magnesite: 150,
      Magnetite: 445,
      Malachite: 148,
      "Milky Quartz": 148,
      Muscovite: 230,
      Olivine: 149,
      Opal: 393,
      Orthoclase: 274,
      Prehnite: 150,
      Pyrite: 148,
      Pyrolusite: 188,
      Pyromorphite: 567,
      Rhodochrosite: 546,
      Rhodonite: 252,
      "Rock Crystal": 148,
      "Rose Quartz": 148,
      Rutile: 458,
      "Satin Spar": 62,
      Selenite: 152,
      Siderite: 150,
      Silver: 150,
      "Smoky Quartz": 148,
      Sodalite: 204,
      Sphalerite: 148,
      Spodumene: 393,
      Staurolite: 232,
      Stibnite: 478,
      Stilbite: 148,
      Sulfur: 321,
      Talc: 173,
      "Tiger's Eye": 150,
      Topaz: 535,
      Tourmaline: 150,
      Tremolite: 228,
      Turquoise: 366,
      Ulexite: 189,
      Vanadinite: 569,
      Willemite: 313,
      Wollastonite: 150,
      Zincite: 217,
      Zircon: 294
    };
  }

  // Regionals subset (the deprecated regionals page's list). Kept exported so
  // regional.js (still reachable by direct URL) and the Custom picker's
  // "+ Regionals" shortcut share one definition.
  if (!global.regionalMineralList) {
    global.regionalMineralList = [
      "Agate",
      "Alabaster",
      "Albite",
      "Almandine",
      "Amazonite",
      "Amethyst",
      "Aragonite",
      "Augite",
      "Aventurine",
      "Azurite",
      "Barite",
      "Beryl",
      "Biotite",
      "Calcite",
      "Celestite",
      "Chalcedony",
      "Chalcopyrite",
      "Citrine",
      "Copper",
      "Corundum",
      "Diamond",
      "Dolomite",
      "Epidote",
      "Fluorapatite",
      "Fluorite",
      "Galena",
      "Goethite",
      "Gold",
      "Graphite",
      "Grossular",
      "Halite",
      "Hematite",
      "Hornblende",
      "Kaolinite",
      "Kyanite",
      "Labradorite",
      "Limonite",
      "Magnetite",
      "Malachite",
      "Milky Quartz",
      "Muscovite",
      "Olivine",
      "Opal",
      "Orthoclase",
      "Pyrite",
      "Rock Crystal",
      "Rose Quartz",
      "Satin Spar",
      "Selenite",
      "Silver",
      "Sodalite",
      "Sphalerite",
      "Staurolite",
      "Sulfur",
      "Talc",
      "Tiger's Eye",
      "Topaz",
      "Tourmaline",
      "Ulexite"
    ];
  }

  if (!global.mineralList) {
    global.mineralList = [
      "Actinolite",
      "Agate",
      "Alabaster",
      "Albite",
      "Almandine",
      "Amazonite",
      "Amethyst",
      "Apophyllite",
      "Aragonite",
      "Augite",
      "Aventurine",
      "Azurite",
      "Barite",
      "Beryl",
      "Biotite",
      "Bornite",
      "Calcite",
      "Celestite",
      "Chalcedony",
      "Chalcopyrite",
      "Chrysocolla",
      "Citrine",
      "Copper",
      "Corundum",
      "Diamond",
      "Dioptase",
      "Dolomite",
      "Epidote",
      "Fluorapatite",
      "Fluorite",
      "Galena",
      "Goethite",
      "Gold",
      "Graphite",
      "Grossular",
      "Halite",
      "Hematite",
      "Hornblende",
      "Jasper",
      "Kaolinite",
      "Kyanite",
      "Labradorite",
      "Lepidolite",
      "Limonite",
      "Magnesite",
      "Magnetite",
      "Malachite",
      "Milky Quartz",
      "Muscovite",
      "Olivine",
      "Opal",
      "Orthoclase",
      "Prehnite",
      "Pyrite",
      "Pyrolusite",
      "Pyromorphite",
      "Rhodochrosite",
      "Rhodonite",
      "Rock Crystal",
      "Rose Quartz",
      "Rutile",
      "Satin Spar",
      "Selenite",
      "Siderite",
      "Silver",
      "Smoky Quartz",
      "Sodalite",
      "Sphalerite",
      "Spodumene",
      "Staurolite",
      "Stibnite",
      "Stilbite",
      "Sulfur",
      "Talc",
      "Tiger's Eye",
      "Topaz",
      "Tourmaline",
      "Tremolite",
      "Turquoise",
      "Ulexite",
      "Vanadinite",
      "Willemite",
      "Wollastonite",
      "Zincite",
      "Zircon"
    ];
  }
})(typeof window !== "undefined" ? window : this);
