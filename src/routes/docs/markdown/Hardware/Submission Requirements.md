# Hardware Submission Requirements

Alchemize accepts hardware projects. When you create your project on the dashboard, choose **Hardware** as the project type.

Everything in the general submission checklist still applies: tracked time, a public repository, a proper README, a description, and two screenshots. On top of that, a reviewer has to be able to rebuild your project from the repository alone, so it must contain the files below.

---

## Tracking Your Time

Tracked time is required. Track hardware work with Hackatime or with [Lapse](https://lapse.hackclub.com). Lapse can sync its time to Hackatime; do that, then link the Hackatime project on the dashboard, because shipping reads your time from it.

---

## Note on 3D Models

Our current policy on 3D model-only ships is that they need to be technical. This can either mean that they are technical in content (i.e., created as a component of a hardware or engineering-based ship) or that they are technical in process (i.e., the process of making them taught you something technical — in practice, this means that the model was created in a CAD software).

**Blender**, as a software primarily geared towards artistic 3D modelling, is not considered technical, so it does not fulfill the "technical in process" criteria. So, you can submit a technical component built in Blender (technical in content) or an artistic model built in CAD (technical in process), but **you cannot submit an artistic model built in Blender** (technical in neither content nor process — this would instead fall under art time and be subject to the 30% rule).

---

## Required Components

| Component | Required if | Notes |
| --- | --- | --- |
| A BOM with: <br>1. All components used in the project (regardless of whether you already own them) <br>2. Specific part names (e.g. "Seeed Studio XIAO RP2040", not "Microcontroller") | Always required, unless the project is 3D model/print only | |
| A schematic and all PCB project files | The project uses a PCB | For KiCad: `.kicad_pro`, `.kicad_sch`, `.kicad_pcb` |
| A wiring diagram | The project has electronic components but does not have a PCB/schematic (or if there are additional components not included on the PCB) | |
| 3D models in a modifiable format | The project includes a 3D printed component (like a case) | `.STEP`, `.STP`, `.F3D`, etc. They can include meshes like `.STL`, but they need `.STEP`/etc. in addition |
| Firmware | The project needs firmware to accomplish its primary purpose (most projects with microcontrollers) | The firmware doesn't need to be tested and can be basic if the project is in the design phase |

---

## CAD

### Disallowed

* Blender (see the Note on 3D Models above)
* Tinkercad

### Use Instead

* Onshape
* Fusion (free version available for students and hobbyists)

---

## Demo Link and Screenshots

The dashboard still asks for a demo link and two screenshots.

* **Demo link:** a stable, public link to a video or photos of your project. If the project is still in the design phase and nothing is built yet, link a video or renders of the design instead.
* **Screenshots:** two distinct views of the project itself, such as photos of the build, PCB renders, or CAD renders. Not screenshots of your editor.

---

## Final Checklist

* Project type set to Hardware
* BOM with every component and specific part names (not needed if the project is 3D model/print only)
* Schematic and PCB project files (if you use a PCB)
* Wiring diagram (if you have electronics that are not on a PCB)
* Modifiable 3D model files (if you have 3D printed parts)
* Firmware (if your project needs it)
* Time tracked with Hackatime or Lapse (Lapse time synced to Hackatime), and the Hackatime project linked on the dashboard
* CAD made in Onshape or Fusion, not Tinkercad, and no artistic models built in Blender
