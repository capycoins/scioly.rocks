(function(global) {
  if (!global) {
    return;
  }

  var registry = global.rockFacts ? Object.assign({}, global.rockFacts) : {};
  var list = [];
  var rockExtras = {
    "Amphibolite": {
      keyCues: ["Dark, dense; amphibole rich", "Weak foliation or lineation", "Medium to coarse crystals"],
      diagnosticTests: ["No acid fizz", "Heavy for its size"]
    },
    "Andesite": {
      keyCues: ["Intermediate gray color", "Aphanitic to porphyritic", "Plagioclase phenocrysts"],
      diagnosticTests: ["No acid fizz", "Fine grained"]
    },
    "Anthracite": {
      keyCues: ["Hard, shiny black", "Conchoidal to splintery fracture", "Clean, high-grade coal"],
      diagnosticTests: ["Low smudge", "No acid fizz"]
    },
    "Arkose": {
      keyCues: ["Pink feldspar grains", "Coarse sandstone", "Feldspar rich"],
      diagnosticTests: ["Grains feel sandy", "No acid fizz"],
      sorting: "Moderately sorted"
    },
    "Banded Iron Formation": {
      keyCues: ["Red and gray banding", "Iron rich layers", "Hard and dense"],
      diagnosticTests: ["Often magnetic", "No acid fizz"]
    },
    "Basalt": {
      keyCues: ["Dark, fine grained", "Mafic", "May be vesicular"],
      diagnosticTests: ["No acid fizz", "Fine grained"]
    },
    "Bauxite": {
      keyCues: ["Earthy, pisolitic texture", "Reddish brown", "Lightweight"],
      diagnosticTests: ["Soft; scratches with knife", "No acid fizz"]
    },
    "Bituminous": {
      keyCues: ["Black coal with banding", "Smudges fingers", "Dull to shiny"],
      diagnosticTests: ["Leaves black streak", "No acid fizz"]
    },
    "Breccia": {
      keyCues: ["Angular clasts", "Poorly sorted", "Clastic texture"],
      diagnosticTests: ["Clasts are angular", "No acid fizz"],
      rounding: "Angular"
    },
    "Chalk": {
      keyCues: ["Soft, white", "Powdery", "Fizzes strongly in acid"],
      diagnosticTests: ["Strong acid fizz", "Scratches with fingernail"]
    },
    "Chert": {
      keyCues: ["Hard, dense", "Conchoidal fracture", "Waxy luster"],
      diagnosticTests: ["Scratches glass", "No acid fizz"]
    },
    "Conglomerate": {
      keyCues: ["Rounded pebbles", "Poorly sorted", "Clastic texture"],
      diagnosticTests: ["Clasts are rounded", "No acid fizz"],
      rounding: "Rounded"
    },
    "Coquina": {
      keyCues: ["Visible shell fragments", "Porous", "Fizzes in acid"],
      diagnosticTests: ["Strong acid fizz", "Shell fragments visible"]
    },
    "Diatomite": {
      keyCues: ["Very light", "Powdery feel", "Fine grained"],
      diagnosticTests: ["Soft; scratches easily", "No acid fizz"]
    },
    "Diorite": {
      keyCues: ["Salt-and-pepper look", "Coarse grained", "Intermediate"],
      diagnosticTests: ["No acid fizz", "Visible crystals"]
    },
    "Dolostone": {
      keyCues: ["Crystalline carbonate", "Tan to gray", "Weak acid reaction"],
      diagnosticTests: ["Weak fizz in cold acid", "Powder fizzes more"]
    },
    "Fossil Limestone": {
      keyCues: ["Visible fossils", "Carbonate rock", "Fizzes in acid"],
      diagnosticTests: ["Strong acid fizz", "Fossils visible"]
    },
    "Gabbro": {
      keyCues: ["Dark, coarse grained", "Mafic minerals", "Heavy"],
      diagnosticTests: ["No acid fizz", "Visible crystals"]
    },
    "Garnet Schist": {
      keyCues: ["Foliated, shiny mica", "Visible garnet crystals", "Schistose texture"],
      diagnosticTests: ["Garnet visible", "Foliation pronounced"]
    },
    "Gneiss": {
      keyCues: ["Light/dark banding", "Coarse grained", "Foliated"],
      diagnosticTests: ["Banded layers", "No acid fizz"]
    },
    "Granite": {
      keyCues: ["Light colored, coarse", "Quartz + feldspar", "Speckled"],
      diagnosticTests: ["No acid fizz", "Visible quartz"]
    },
    "Greywacke": {
      keyCues: ["Dark, muddy sandstone", "Poorly sorted", "Matrix rich"],
      diagnosticTests: ["Sand grains in clay matrix", "No acid fizz"],
      sorting: "Poorly sorted"
    },
    "Lignite": {
      keyCues: ["Brown coal", "Crumbly", "Low grade"],
      diagnosticTests: ["Leaves brown streak", "No acid fizz"]
    },
    "Marble": {
      keyCues: ["Crystalline carbonate", "Sugary texture", "Fizzes in acid"],
      diagnosticTests: ["Strong acid fizz", "Scratches with knife"]
    },
    "Mica Schist": {
      keyCues: ["Shiny mica sheets", "Foliated", "Medium to coarse"],
      diagnosticTests: ["Mica sheen", "Foliation easy to split"]
    },
    "Obsidian": {
      keyCues: ["Glassy, black", "Conchoidal fracture", "No crystals"],
      diagnosticTests: ["Sharp conchoidal fracture", "No acid fizz"]
    },
    "Oolitic Limestone": {
      keyCues: ["Tiny ooids", "Carbonate rock", "Fizzes in acid"],
      diagnosticTests: ["Strong acid fizz", "Ooids visible"]
    },
    "Pegmatite": {
      keyCues: ["Very coarse crystals", "Granite-like", "Feldspar + quartz"],
      diagnosticTests: ["Very large crystals", "No acid fizz"]
    },
    "Peridotite": {
      keyCues: ["Greenish, ultramafic", "Olivine rich", "Dense"],
      diagnosticTests: ["No acid fizz", "Olivine grains visible"]
    },
    "Phyllite": {
      keyCues: ["Silky sheen", "Fine foliation", "Wavy surfaces"],
      diagnosticTests: ["Sheen from tiny micas", "Foliation finer than schist"]
    },
    "Pumice": {
      keyCues: ["Very light", "Frothy vesicles", "Light color"],
      diagnosticTests: ["May float", "No acid fizz"]
    },
    "Quartz Sandstone": {
      keyCues: ["Well sorted sand", "Quartz rich", "Light color"],
      diagnosticTests: ["Grains feel sandy", "No acid fizz"],
      sorting: "Well sorted"
    },
    "Quartzite": {
      keyCues: ["Very hard", "Interlocking quartz", "Sugary texture"],
      diagnosticTests: ["Scratches glass", "Breaks across grains"]
    },
    "Rhyolite": {
      keyCues: ["Light, fine grained", "Felsic", "May be porphyritic"],
      diagnosticTests: ["No acid fizz", "Fine grained"]
    },
    "Scoria": {
      keyCues: ["Dark vesicular", "Heavier than pumice", "Mafic"],
      diagnosticTests: ["Does not float", "No acid fizz"]
    },
    "Serpentinite": {
      keyCues: ["Green, waxy", "Slick feel", "Massive"],
      diagnosticTests: ["Waxy/greasy feel", "No acid fizz"]
    },
    "Shale": {
      keyCues: ["Fissile layers", "Very fine grained", "Dull"],
      diagnosticTests: ["Breaks into thin sheets", "No acid fizz"]
    },
    "Siltstone": {
      keyCues: ["Fine gritty feel", "Thin bedding", "Not fissile"],
      diagnosticTests: ["Feels gritty", "No acid fizz"]
    },
    "Slate": {
      keyCues: ["Slaty cleavage", "Very fine grained", "Dull luster"],
      diagnosticTests: ["Splits into flat plates", "No acid fizz"]
    },
    "Syenite": {
      keyCues: ["Coarse grained", "Alkali feldspar rich", "Little quartz"],
      diagnosticTests: ["No acid fizz", "Visible feldspar"]
    },
    "Talc Schist (Soapstone)": {
      keyCues: ["Very soft", "Soapy feel", "Green to gray"],
      diagnosticTests: ["Scratches with fingernail", "No acid fizz"]
    },
    "Travertine": {
      keyCues: ["Banded, porous carbonate", "Tan to white", "Fizzes in acid"],
      diagnosticTests: ["Strong acid fizz", "Porous banding"]
    },
    "Tuff": {
      keyCues: ["Ash-sized fragments", "Lightweight", "Layered"],
      diagnosticTests: ["Volcanic ash fragments", "No acid fizz"]
    },
    "Tuff Breccia": {
      keyCues: ["Angular volcanic clasts", "Ash matrix", "Poorly sorted"],
      diagnosticTests: ["Angular volcanic fragments", "No acid fizz"]
    }
  };

  function register(name, info, aliases) {
    if (!name || !info) {
      return;
    }
    var extra = rockExtras[name] || {};
    var data = Object.assign({}, info, extra);
    if (Array.isArray(aliases) && aliases.length) {
      data.aliases = aliases.slice();
    }
    registry[name] = data;
    list.push(name);
    if (Array.isArray(aliases)) {
      aliases.forEach(function(alias) {
        if (alias) {
          registry[alias] = data;
        }
      });
    }
  }

  register("Amphibolite", {
    slug: "Amphibolite",
    count: 68,
    type: "Metamorphic (foliated)",
    texture: "Medium to coarse, amphibole-rich",
    composition: "Hornblende + plagioclase",
    protolith: "Basalt or gabbro",
    notes: "Dark, dense; may show weak foliation."
  });

  register("Andesite", {
    slug: "Andesite",
    count: 50,
    type: "Igneous (extrusive, intermediate)",
    texture: "Aphanitic to porphyritic",
    composition: "Plagioclase + amphibole/pyroxene",
    environment: "Volcanic arcs",
    notes: "Intermediate volcanic rock; lighter than basalt."
  });

  register("Anthracite", {
    slug: "Anthracite",
    count: 60,
    type: "Metamorphic (non-foliated)",
    texture: "Very fine, shiny",
    composition: "Mostly carbon",
    protolith: "Bituminous coal",
    notes: "Hard, glossy; highest grade coal."
  }, ["Anthracite Coal"]);

  register("Arkose", {
    slug: "Arkose",
    count: 55,
    type: "Sedimentary (clastic sandstone)",
    texture: "Coarse, feldspar-rich",
    composition: "Quartz + feldspar",
    grainSize: "Sand",
    environment: "Alluvial fans, near granitic sources",
    notes: "Pinkish sandstone with abundant feldspar."
  });

  register("Banded Iron Formation", {
    slug: "BandedIronFormation",
    count: 59,
    type: "Sedimentary (chemical)",
    texture: "Banded layers",
    composition: "Iron oxides + chert",
    environment: "Precambrian marine basins",
    notes: "Alternating red and gray bands."
  }, ["BIF", "Banded-Iron Formation"]);

  register("Basalt", {
    slug: "Basalt",
    count: 50,
    type: "Igneous (extrusive, mafic)",
    texture: "Aphanitic; may be vesicular",
    composition: "Plagioclase + pyroxene, with or without olivine",
    environment: "Oceanic crust, lava flows",
    notes: "Dark, fine-grained."
  });

  register("Bauxite", {
    slug: "Bauxite",
    count: 100,
    type: "Sedimentary (residual)",
    texture: "Earthy, pisolitic",
    composition: "Aluminum oxides/hydroxides",
    environment: "Intense tropical weathering",
    notes: "Primary aluminum ore; often reddish."
  });

  register("Bituminous", {
    slug: "Bituminous",
    count: 40,
    type: "Sedimentary (organic)",
    texture: "Layered coal",
    composition: "Carbon-rich organic matter",
    environment: "Swampy basins",
    notes: "Dull to shiny black coal."
  }, ["Bituminous Coal"]);

  register("Breccia", {
    slug: "Breccia",
    count: 75,
    type: "Sedimentary (clastic)",
    texture: "Angular clasts",
    composition: "Rock fragments in finer matrix",
    grainSize: "Gravel",
    environment: "Alluvial fans, fault zones",
    notes: "Looks like angular conglomerate."
  });

  register("Chalk", {
    slug: "Chalk",
    count: 50,
    type: "Sedimentary (biochemical limestone)",
    texture: "Very fine, powdery",
    composition: "Calcite microfossils",
    environment: "Marine",
    notes: "Soft, white; composed of coccoliths."
  });

  register("Chert", {
    slug: "Chert",
    count: 70,
    type: "Sedimentary (chemical/biochemical)",
    texture: "Cryptocrystalline",
    composition: "Microcrystalline quartz",
    environment: "Marine silica deposition",
    notes: "Hard; conchoidal fracture."
  });

  register("Conglomerate", {
    slug: "Conglomerate",
    count: 60,
    type: "Sedimentary (clastic)",
    texture: "Rounded clasts",
    composition: "Pebbles in sand/silt matrix",
    grainSize: "Gravel",
    environment: "High-energy rivers, beaches",
    notes: "Rounded pebbles cemented."
  });

  register("Coquina", {
    slug: "Coquina",
    count: 40,
    type: "Sedimentary (bioclastic limestone)",
    texture: "Fragmental shells",
    composition: "Shell fragments (calcite/aragonite)",
    environment: "Shallow marine",
    notes: "Visible shell pieces; poorly cemented."
  });

  register("Diatomite", {
    slug: "Diatomite",
    count: 50,
    type: "Sedimentary (biochemical)",
    texture: "Soft, powdery",
    composition: "Silica from diatom frustules",
    environment: "Lakes or marine",
    notes: "Very light; chalky feel."
  });

  register("Diorite", {
    slug: "Diorite",
    count: 48,
    type: "Igneous (intrusive, intermediate)",
    texture: "Phaneritic",
    composition: "Plagioclase + hornblende/biotite",
    environment: "Plutonic",
    notes: "Salt-and-pepper appearance."
  });

  register("Dolostone", {
    slug: "Dolostone",
    count: 70,
    type: "Sedimentary (chemical)",
    texture: "Crystalline",
    composition: "Dolomite mineral",
    environment: "Evaporitic/marine",
    notes: "Fizzes weakly in cold HCl (powder helps)."
  });

  register("Fossil Limestone", {
    slug: "FossilLimestone",
    count: 50,
    type: "Sedimentary (biochemical limestone)",
    texture: "Fossiliferous",
    composition: "Calcite with fossils",
    environment: "Marine",
    notes: "Visible fossils in limestone."
  }, ["Fossiliferous Limestone"]);

  register("Gabbro", {
    slug: "Gabbro",
    count: 50,
    type: "Igneous (intrusive, mafic)",
    texture: "Phaneritic",
    composition: "Plagioclase + pyroxene, with or without olivine",
    environment: "Oceanic crust, plutonic",
    notes: "Coarse-grained basalt equivalent."
  });

  register("Garnet Schist", {
    slug: "GarnetSchist",
    count: 60,
    type: "Metamorphic (foliated)",
    texture: "Schistose with garnet",
    composition: "Micas + garnet with or without quartz",
    protolith: "Shale or mudstone",
    notes: "Foliated with visible garnet crystals."
  });

  register("Gneiss", {
    slug: "Gneiss",
    count: 75,
    type: "Metamorphic (foliated)",
    texture: "Gneissic banding",
    composition: "Quartz + feldspar + mica",
    protolith: "Granite or sedimentary rocks",
    notes: "Light and dark banding; coarse."
  });

  register("Granite", {
    slug: "Granite",
    count: 75,
    type: "Igneous (intrusive, felsic)",
    texture: "Phaneritic",
    composition: "Quartz + feldspar + mica",
    environment: "Plutonic",
    notes: "Light-colored, coarse-grained."
  });

  register("Greywacke", {
    slug: "Greywacke",
    count: 55,
    type: "Sedimentary (clastic sandstone)",
    texture: "Poorly sorted, matrix-rich",
    composition: "Quartz + rock fragments + clay",
    grainSize: "Sand",
    environment: "Turbidites, deep marine",
    notes: "Dark, muddy sandstone."
  });

  register("Lignite", {
    slug: "Lignite",
    count: 50,
    type: "Sedimentary (organic)",
    texture: "Brown, crumbly coal",
    composition: "Carbon-rich organic matter",
    environment: "Swampy basins",
    notes: "Low-grade coal."
  }, ["Lignite Coal"]);

  register("Marble", {
    slug: "Marble",
    count: 44,
    type: "Metamorphic (non-foliated)",
    texture: "Crystalline",
    composition: "Calcite or dolomite",
    protolith: "Limestone or dolostone",
    notes: "Fizzes with HCl; sugary texture."
  });

  register("Mica Schist", {
    slug: "MicaSchist",
    count: 36,
    type: "Metamorphic (foliated)",
    texture: "Schistose, shiny",
    composition: "Muscovite/biotite + quartz",
    protolith: "Shale or mudstone",
    notes: "Shiny foliation from micas."
  });

  register("Obsidian", {
    slug: "Obsidian",
    count: 50,
    type: "Igneous (extrusive, felsic)",
    texture: "Glassy",
    composition: "Volcanic glass (silica-rich)",
    environment: "Rapidly cooled lava",
    notes: "Conchoidal fracture; no crystals."
  });

  register("Oolitic Limestone", {
    slug: "OoliticLimestone",
    count: 50,
    type: "Sedimentary (chemical/biochemical limestone)",
    texture: "Oolitic (small spheres)",
    composition: "Calcite ooids",
    environment: "Warm, shallow marine",
    notes: "Looks like fish eggs."
  });

  register("Pegmatite", {
    slug: "Pegmatite",
    count: 50,
    type: "Igneous (intrusive, felsic)",
    texture: "Pegmatitic (very coarse)",
    composition: "Quartz + feldspar + mica",
    environment: "Late-stage granitic intrusions",
    notes: "Extremely large crystals."
  });

  register("Peridotite", {
    slug: "Peridotite",
    count: 50,
    type: "Igneous (intrusive, ultramafic)",
    texture: "Phaneritic",
    composition: "Olivine + pyroxene",
    environment: "Upper mantle",
    notes: "Greenish, dense."
  });

  register("Phyllite", {
    slug: "Phyllite",
    count: 39,
    type: "Metamorphic (foliated)",
    texture: "Phyllitic sheen",
    composition: "Fine micas + quartz",
    protolith: "Shale",
    notes: "Silky sheen; between slate and schist."
  });

  register("Pumice", {
    slug: "Pumice",
    count: 50,
    type: "Igneous (extrusive, felsic)",
    texture: "Vesicular, frothy",
    composition: "Volcanic glass",
    environment: "Explosive eruptions",
    notes: "Very light; may float."
  });

  register("Quartz Sandstone", {
    slug: "QuartzSandstone",
    count: 20,
    type: "Sedimentary (clastic sandstone)",
    texture: "Well-sorted",
    composition: "Mostly quartz",
    grainSize: "Sand",
    environment: "Beaches, deserts",
    notes: "Hard, light-colored sandstone."
  }, ["Quartz Arenite"]);

  register("Quartzite", {
    slug: "Quartzite",
    count: 60,
    type: "Metamorphic (non-foliated)",
    texture: "Granular, interlocking",
    composition: "Recrystallized quartz",
    protolith: "Quartz sandstone",
    notes: "Very hard; breaks through grains."
  });

  register("Rhyolite", {
    slug: "Rhyolite",
    count: 50,
    type: "Igneous (extrusive, felsic)",
    texture: "Aphanitic to porphyritic",
    composition: "Quartz + feldspar",
    environment: "Continental volcanism",
    notes: "Felsic equivalent of granite."
  });

  register("Scoria", {
    slug: "Scoria",
    count: 50,
    type: "Igneous (extrusive, mafic)",
    texture: "Vesicular",
    composition: "Basaltic glass and minerals",
    environment: "Cinder cones",
    notes: "Dark vesicular; heavier than pumice."
  });

  register("Serpentinite", {
    slug: "Serpentinite",
    count: 80,
    type: "Metamorphic (non-foliated)",
    texture: "Massive, waxy",
    composition: "Serpentine minerals",
    protolith: "Ultramafic rocks",
    notes: "Green, slick; may show veining."
  });

  register("Shale", {
    slug: "Shale",
    count: 60,
    type: "Sedimentary (clastic)",
    texture: "Fissile",
    composition: "Clay minerals + silt",
    grainSize: "Clay to silt",
    environment: "Low-energy water",
    notes: "Splits into thin sheets."
  });

  register("Siltstone", {
    slug: "Siltstone",
    count: 65,
    type: "Sedimentary (clastic)",
    texture: "Fine, gritty",
    composition: "Silt-sized quartz/feldspar",
    grainSize: "Silt",
    environment: "Low-energy water",
    notes: "Feels gritty; not fissile."
  });

  register("Slate", {
    slug: "Slate",
    count: 75,
    type: "Metamorphic (foliated)",
    texture: "Slaty cleavage",
    composition: "Fine micas + quartz",
    protolith: "Shale",
    notes: "Splits into thin plates; dull."
  });

  register("Syenite", {
    slug: "Syenite",
    count: 50,
    type: "Igneous (intrusive, intermediate-felsic)",
    texture: "Phaneritic",
    composition: "Alkali feldspar + hornblende",
    environment: "Plutonic",
    notes: "Similar to granite but little quartz."
  });

  register("Talc Schist (Soapstone)", {
    slug: "TalcSchistSoapstone",
    count: 30,
    type: "Metamorphic (non-foliated to schistose)",
    texture: "Soapy, talc-rich",
    composition: "Talc with or without chlorite",
    protolith: "Ultramafic rocks",
    notes: "Very soft; scratches with fingernail."
  }, ["Soapstone", "Talc Schist"]);

  register("Travertine", {
    slug: "Travertine",
    count: 50,
    type: "Sedimentary (chemical limestone)",
    texture: "Banded, porous",
    composition: "Calcite",
    environment: "Hot springs, caves",
    notes: "Layered, often tan."
  });

  register("Tuff", {
    slug: "Tuff",
    count: 50,
    type: "Igneous (pyroclastic)",
    texture: "Ash-sized fragments",
    composition: "Volcanic ash and glass",
    environment: "Explosive eruptions",
    notes: "Consolidated ash."
  });

  register("Tuff Breccia", {
    slug: "TuffBreccia",
    count: 7,
    type: "Igneous (pyroclastic)",
    texture: "Ash with large angular clasts",
    composition: "Volcanic fragments",
    environment: "Explosive eruptions",
    notes: "Breccia with volcanic ash matrix."
  });

  global.rockFacts = registry;
  global.rockList = list;

  // Regionals rock subset: everything except the specimens below. Used by the
  // Custom picker's "+ Regionals" shortcut (pairs with regionalMineralList in
  // mineralData.js).
  var regionalRockExclusions = {
    "Amphibolite": true,
    "Greywacke": true,
    "Serpentinite": true,
    "Siltstone": true,
    "Syenite": true,
    "Talc Schist (Soapstone)": true,
    "Tuff": true,
    "Tuff Breccia": true
  };
  global.regionalRockList = list.filter(function(name) {
    return !regionalRockExclusions[name];
  });
})(typeof window !== "undefined" ? window : this);
