export type ReviewPrompt = [id: string, title: string, unit?: string];
type Stage = { prototype: ReviewPrompt[]; productionOnly: ReviewPrompt[] };

export const pcbReviewStages: Record<string, Stage> = {
  Schematic: {
    prototype: [
      ['sch-pinmap', 'Match symbol pin numbers, including exposed pads, to the exact component package.'],
      ['sch-rails', 'Trace each supply from its input to the power and ground pins of every load.'],
      ['sch-bypass', 'Check the bypass and bulk capacitors specified for each supply pin and regulator.'],
      ['sch-connector', 'Check connector pin numbering against the mating-face drawing and the cable wiring.'],
      ['sch-start', 'Check how enable, reset and boot-select pins are driven during power-up.'],
      ['sch-erc', 'Run the electrical rules check and account for unconnected pins, undriven nets and exceptions.'],
    ],
    productionOnly: [
      ['sch-logic', 'Compare driver output levels with receiver input thresholds across each voltage domain.'],
      ['sch-current', 'Calculate the simultaneous load current on a selected rail and compare it with its available current.', 'A'],
      ['sch-rating', 'Check the voltage, current and power ratings of parts against their expected operating conditions.'],
      ['sch-feedback', 'Calculate the regulator setpoint from the fitted feedback values and check it against the rail limits.', 'V'],
    ],
  },
  'PCB layout': {
    prototype: [
      ['layout-footprint', 'Check pad numbering, pitch and pin-one orientation against the package drawing before routing.'],
      ['layout-fit', 'Overlay the mechanical drawing and check the outline, mounting holes, connectors and keepouts.'],
      ['layout-loop', 'Trace the loop from each bypass capacitor through the supply pin and back to the capacitor ground.'],
      ['layout-return', 'Follow the reference copper beneath critical traces and check the return path at layer changes.'],
      ['layout-gap', 'Measure the tightest copper clearance in a selected net class against your routing limit.', 'mm'],
      ['layout-drc', 'Refill copper zones, run layout rules and resolve unrouted connections and unexpected violations.'],
    ],
    productionOnly: [
      ['layout-width', 'Measure the narrowest copper neck on a selected high-current path.', 'mm'],
      ['layout-skew', 'Measure routed length mismatch on a pair or bus with a project matching requirement.', 'mm'],
      ['layout-access', 'Check that a probe can reach the rail, ground, reset and programming test points after assembly.'],
      ['layout-marks', 'Check that polarity, pin one and connector markings remain readable with components fitted.'],
    ],
  },
  'Fabrication files': {
    prototype: [
      ['files-layers', 'Open the exported copper and mask layers in a separate viewer and check their order and orientation.'],
      ['files-drill', 'Overlay drills and slots on pads and the outline. Check alignment and plated versus unplated features.'],
      ['files-outline', 'Follow the exported perimeter and each cutout to check for gaps or duplicate cuts.'],
    ],
    productionOnly: [
      ['files-stack', 'Match layer order, copper weights and finished thickness on the fabrication drawing to the order.'],
      ['files-assembly', 'Match fitted references and rotations in the placement file to the BOM and assembly drawing.'],
      ['files-archive', 'Open the archive being sent to the shop and cross-check its files against the approved PCB revision.'],
    ],
  },
  'Bare-board inspection': {
    prototype: [
      ['bare-id', 'Match the received PCB revision and connector orientation to the fabrication drawing.'],
      ['bare-surface', 'Inspect pads, mask openings and plated holes under magnification for bridges, damage or blocked holes.'],
      ['bare-open', 'On the unpowered bare PCB, check continuity between two accessible points that should share a net.'],
      ['bare-isolation', 'On the unpopulated PCB, check that a selected supply net is isolated from ground where the schematic calls for isolation.'],
    ],
    productionOnly: [
      ['bare-thickness', 'Measure the delivered board thickness and compare it with the ordered range.', 'mm'],
      ['bare-holes', 'Check a critical mounting-hole spacing against the mechanical drawing.', 'mm'],
      ['bare-edge', 'Try the bare board in its fixture and check edge connectors, slots and locating features for fit.'],
    ],
  },
  'Assembled-board bring-up': {
    prototype: [
      ['bench-polarity', 'With power off, verify fitted part orientation and inspect solder joints at fine-pitch parts and power connectors.'],
      ['bench-short', 'With supplies disconnected and capacitors discharged, check rail-to-ground resistance for an unexpected short before applying power.'],
      ['bench-current', 'Use a current-limited bench supply and record input current in the specified first-power state.', 'mA'],
      ['bench-voltage', 'Measure a selected rail at the load and compare the voltage with its intended range.', 'V'],
      ['bench-boot', 'Verify reset release, clock activity and access through the intended programming or debug connector.'],
    ],
    productionOnly: [
      ['bench-ripple', 'Measure peak-to-peak rail ripple at the load and record the load state and probe setup.', 'mV'],
      ['bench-interface', 'Send a known transaction over a fitted interface and verify the response at the board connector.'],
      ['bench-io', 'Exercise a physical input and output and compare the observed signals with the schematic pin mapping.'],
      ['bench-repeat', 'Power-cycle the assembled board and record whether it returns to its intended startup state.'],
    ],
  },
};
