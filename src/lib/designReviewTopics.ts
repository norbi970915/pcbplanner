import type { ReviewPrompt } from './pcbReviewTemplate';

type DesignTopic = {
  stage: string;
  title: string;
  existingIds: string[];
  prototype: ReviewPrompt[];
  productionOnly: ReviewPrompt[];
};

export const designTopics: DesignTopic[] = [
  {
    stage: 'Schematic', title: 'Sheet connectivity', existingIds: ['sch-erc'],
    prototype: [
      ['sch-review-net-alias', 'Does highlighting each cross-sheet supply and enable net reach the intended pins on every sheet?'],
      ['sch-review-pin-junction', 'At wire crossings near IC pins, does the netlist agree with the intended junctions?'],
      ['sch-review-repeat-channel', 'When two channels share a circuit block, are only the intended nets common between them?'],
    ],
    productionOnly: [
      ['sch-review-unused', 'For each spare input, does its electrical connection match the device’s unused-pin instructions?'],
      ['sch-review-bus', 'After bus expansion, does each numbered signal reach the same bit at the far endpoint?'],
      ['sch-review-connector-view', 'Do the harness and schematic use the same reference for connector numbering when viewed from opposite sides?'],
      ['sch-review-option-net', 'For each assembly option, can a stuffing change leave a required signal disconnected?'],
      ['sch-review-net-tie', 'Where two named grounds meet, does the netlist show exactly the intended connection?'],
      ['sch-review-eco', 'Does the board update preview contain only the component and connectivity changes approved for this revision?'],
    ],
  },
  {
    stage: 'Schematic', title: 'Parts and pin assignments', existingIds: ['sch-pinmap'],
    prototype: [
      ['sch-review-part-suffix', 'Does the orderable part suffix match the pinout, temperature range and interface variant used in the design?'],
      ['sch-review-multiunit', 'For a multi-unit symbol, where are the shared supply pins and unused amplifier or logic sections connected?'],
      ['sch-review-pad-type', 'How should the exposed pad be connected for this exact device variant?'],
    ],
    productionOnly: [
      ['sch-review-alternate', 'Can each approved substitute use the same pin mapping and external component values?'],
      ['sch-review-polar-part', 'For each polarized capacitor or diode, does the symbol polarity agree with the expected DC bias?'],
      ['sch-review-passive-power', 'At maximum continuous load, how much power does the most heavily loaded resistor dissipate?', 'W'],
      ['sch-review-jumper', 'With each jumper in its shipped position, which source drives the selected net?'],
      ['sch-review-fitted', 'Does the default population omit any pull, link or reference needed to boot the assembly?'],
      ['sch-review-pin-mux', 'Can the required peripheral functions be assigned simultaneously on the selected package?'],
    ],
  },
  {
    stage: 'Schematic', title: 'Input power and protection', existingIds: ['sch-rails'],
    prototype: [
      ['sch-review-power-route', 'For each allowed input connector, trace the complete path from source through protection to the first rail.'],
      ['sch-review-reverse', 'If input polarity can be reversed, which component blocks current and what voltage appears downstream?'],
      ['sch-review-source-pair', 'With two supplies attached, can either source drive current back into the other?'],
    ],
    productionOnly: [
      ['sch-review-trip', 'Can the selected input protection carry normal startup current while protecting the connector and feed path?'],
      ['sch-review-hotplug', 'When a cable is connected to a discharged input capacitor bank, where is the charging current limited?'],
      ['sch-review-clamp', 'Does the input clamp’s operating range leave room for the highest allowed steady input?'],
      ['sch-review-switch-rate', 'At minimum gate drive, what dissipation is expected in the input pass device?'],
      ['sch-review-off-leak', 'With main power off and an external signal present, which protection or input paths could lift an internal rail?'],
      ['sch-review-supply-headroom', 'At the lowest allowed source voltage and peak load, what voltage reaches the first regulator input?', 'V'],
    ],
  },
  {
    stage: 'Schematic', title: 'Rail generation and storage', existingIds: ['sch-feedback', 'sch-current', 'sch-bypass'],
    prototype: [
      ['sch-review-reg-range', 'Across the input range, can the chosen regulator maintain its output at the board’s intended load?'],
      ['sch-review-cap-bias', 'At operating voltage, does the effective output capacitance meet the regulator’s stability requirement?'],
      ['sch-review-enable-default', 'With the controller held in reset, what voltage sets each regulator enable pin?'],
    ],
    productionOnly: [
      ['sch-review-inductor', 'Does the inductor retain enough inductance at predicted peak current and temperature?'],
      ['sch-review-discharge', 'After shutdown, how does each rail discharge before the next permitted restart?'],
      ['sch-review-ldo-loss', 'At high line and maximum load, what dissipation must the linear regulator handle?', 'W'],
      ['sch-review-compensation', 'For an externally compensated supply, does the compensation network match the fitted output network?'],
      ['sch-review-sense-point', 'Where do the regulator’s feedback signal and reference return sense the output voltage?'],
      ['sch-review-startup-load', 'Can the rail start into the actual capacitive load and downstream modules without cycling its current limit?'],
    ],
  },
  {
    stage: 'Schematic', title: 'Reset, clocks and boot', existingIds: ['sch-start'],
    prototype: [
      ['sch-review-reset-width', 'Does the reset source hold the processor in reset long enough after the last required rail becomes valid?'],
      ['sch-review-strap', 'At the instant boot straps are sampled, what drives each shared pin?'],
      ['sch-review-clock-type', 'Do clock input mode and external connections match the fitted crystal, resonator or oscillator?'],
    ],
    productionOnly: [
      ['sch-review-crystal-load', 'What load capacitance does the crystal see after pin and PCB parasitics are included?', 'pF'],
      ['sch-review-osc-level', 'Across supply corners, is the oscillator output swing acceptable at the receiving clock input?'],
      ['sch-review-clock-ready', 'Can firmware or reset logic release a clock-dependent device before its reference clock is available?'],
      ['sch-review-reset-wired', 'If multiple devices can assert reset, can any pair actively drive opposite levels?'],
      ['sch-review-brownout', 'When the input supply dips and recovers, which circuit establishes a defined restart state?'],
      ['sch-review-recovery', 'With unusable application firmware, how can the board enter its recovery or bootloader mode?'],
    ],
  },
  {
    stage: 'Schematic', title: 'Digital buses and timing', existingIds: ['sch-logic'],
    prototype: [
      ['sch-review-pullup', 'For each open-drain bus, which rail supplies its pull-ups and which devices must tolerate that voltage?'],
      ['sch-review-address', 'For the fitted strap options, does every device on a shared bus have a usable address?'],
      ['sch-review-idle', 'While the host is resetting, what holds chip selects and output enables inactive?'],
    ],
    productionOnly: [
      ['sch-review-rise', 'At estimated bus capacitance and fitted pull-up resistance, what rise time is expected?', 'ns'],
      ['sch-review-contention', 'On a shared data line, what prevents two transmitters from enabling at once?'],
      ['sch-review-translation', 'Does each translator support the actual signal direction, drive type and power sequence?'],
      ['sch-review-termination', 'Does the schematic termination match the signalling method and the intended endpoints?'],
      ['sch-review-setup', 'At the specified clock rate, what setup margin remains after transmitter and receiver timing allowances?', 'ns'],
      ['sch-review-unpowered-io', 'Can a powered bus master drive a disabled peripheral beyond its allowed input injection current?'],
    ],
  },
  {
    stage: 'Schematic', title: 'Analog signal paths', existingIds: [],
    prototype: [
      ['sch-review-analog-range', 'At the highest and lowest expected sensor output, where does the amplifier input sit within its common-mode range?'],
      ['sch-review-adc-span', 'Including gain and offset, does the converter input stay within its usable span?'],
      ['sch-review-sensor-return', 'Which conductor returns sensor excitation current, and could its drop appear in the measured signal?'],
    ],
    productionOnly: [
      ['sch-review-settling', 'Can the source impedance and input network charge the ADC sampling capacitor within the acquisition interval?'],
      ['sch-review-ref-drive', 'Does the reference source support the reference pin’s load and required local capacitance?'],
      ['sch-review-alias', 'Given the sample rate, what unwanted input frequencies can fold into the measurement band?'],
      ['sch-review-bias-path', 'Across a coupling capacitor, how is the downstream input biased when the source is unplugged?'],
      ['sch-review-gain-error', 'What output error follows from the worst-case ratio of the gain-setting resistors?', 'mV'],
      ['sch-review-amp-load', 'Can the output stage drive the cable or capacitive load through the fitted isolation network?'],
    ],
  },
  {
    stage: 'Schematic', title: 'External connections', existingIds: ['sch-connector'],
    prototype: [
      ['sch-review-cable-power', 'For every powered cable pin, where is its paired return and what current can the pair carry?'],
      ['sch-review-connector-esd', 'For each exposed signal, where does a transient current return after its protection device conducts?'],
      ['sch-review-crosswire', 'If two similar cables can be interchanged, what would each board pin receive?'],
    ],
    productionOnly: [
      ['sch-review-shield', 'Where does the connector shell connect, and how is that connection made when the enclosure is absent?'],
      ['sch-review-cable-bias', 'With the remote end disconnected, what state does the local receiver report?'],
      ['sch-review-balance', 'Are both legs of a balanced interface loaded by equivalent protection and bias networks?'],
      ['sch-review-transceiver-enable', 'At startup and shutdown, when does the external bus driver become enabled?'],
      ['sch-review-disconnect', 'If a cable is removed under normal load, which local nodes can be left charged or floating?'],
      ['sch-review-common-mode', 'For the expected ground difference between boards, does the receiver retain enough common-mode range?'],
    ],
  },
  {
    stage: 'Schematic', title: 'Loads, drivers and ratings', existingIds: ['sch-rating'],
    prototype: [
      ['sch-review-gate', 'What holds each power switch off while its driving pin is unpowered or high impedance?'],
      ['sch-review-flyback', 'When an inductive load switches off, trace the path taken by the remaining current.'],
      ['sch-review-driver-current', 'Does each indicator, relay or actuator driver stay within its drive rating at maximum supply?'],
    ],
    productionOnly: [
      ['sch-review-gate-charge', 'Can the driver charge and discharge its switch gate fast enough at the intended switching frequency?'],
      ['sch-review-surge', 'Can the selected shunt or series resistor withstand the pulse energy of the longest expected transient?'],
      ['sch-review-divider', 'At maximum input, how is voltage distributed among series divider resistors relative to their working ratings?'],
      ['sch-review-fault-loss', 'If a load stalls, which component first reaches its current or dissipation limit?'],
      ['sch-review-sense-range', 'At peak load, what differential voltage reaches the current-sense input?', 'mV'],
      ['sch-review-led-variation', 'Across LED forward-voltage and supply tolerances, what is the maximum indicator current?', 'mA'],
    ],
  },
  {
    stage: 'Schematic', title: 'Bring-up access and diagnosis', existingIds: [],
    prototype: [
      ['sch-review-probe-rails', 'Can each independently enabled rail be measured against an identified local ground?'],
      ['sch-review-program', 'Trace power sense, reset, data and ground from the programmer connector to the target device.'],
      ['sch-review-isolate', 'Where could a reviewer disconnect a suspect rail or peripheral while diagnosing a first board?'],
    ],
    productionOnly: [
      ['sch-review-fixture-drive', 'Could an attached test fixture drive a signal that the board is already driving?'],
      ['sch-review-fixture-power', 'When the fixture powers only one domain, how are its signal levels kept valid at the other domains?'],
      ['sch-review-measure-current', 'Can a rail current be measured without interrupting unrelated loads?'],
      ['sch-review-loopback', 'Which accessible signals allow a loopback test to distinguish a connector fault from a controller fault?'],
      ['sch-review-cal-inject', 'Where can a known analog stimulus be applied, and what circuit loads it during calibration?'],
      ['sch-review-diag-state', 'What observable signal distinguishes a board held in reset from a board running the wrong firmware?'],
    ],
  },
  {
    stage: 'PCB layout', title: 'Footprints and mechanical fit', existingIds: ['layout-footprint', 'layout-fit'],
    prototype: [
      ['lay-review-mirrored', 'On bottom-side connectors, does the board view put pin one at the correct physical end?'],
      ['lay-review-land', 'Overlay the dimensioned package drawing on the footprint. Where do its minimum and maximum leads land on copper?'],
      ['lay-review-mount', 'With washers and standoffs drawn at full size, which nearby pads or tracks could they contact?'],
    ],
    productionOnly: [
      ['lay-review-mating', 'Can the mating plug enter and latch without hitting neighboring parts or the enclosure?'],
      ['lay-review-pressfit', 'Does the specified finished hole suit the actual press-fit pin tolerance?'],
      ['lay-review-datum', 'Do connector centerlines and fixture holes reference the same datums as the mechanical drawing?'],
      ['lay-review-bend', 'Do tall or heavy components sit in areas stressed by connectors, screws or board flex?'],
      ['lay-review-tab', 'Where do breakaway tabs leave material relative to mating edges and mounting features?'],
      ['lay-review-zheight', 'What clearance remains above the tallest part after board and enclosure tolerances?', 'mm'],
    ],
  },
  {
    stage: 'PCB layout', title: 'Placement and local power loops', existingIds: ['layout-loop'],
    prototype: [
      ['lay-review-bypass-via', 'Highlight a supply pin, its capacitor and the return via. Which segment dominates the loop area?'],
      ['lay-review-hot-loop', 'In the converter’s two switching states, which copper carries the abruptly changing current?'],
      ['lay-review-feedback-route', 'Does the feedback divider sample the intended output point without running beside the switching node?'],
    ],
    productionOnly: [
      ['lay-review-bulk-entry', 'Can a load transient draw charge from the bulk capacitor without first traversing a narrow connector feed?'],
      ['lay-review-switch-copper', 'Does switch-node copper overlap sensitive traces or planes on neighboring layers?'],
      ['lay-review-driver-loop', 'Trace the gate drive and source return together. Do they share copper with the load current?'],
      ['lay-review-snubber', 'Does the fitted snubber connect directly across the two nodes responsible for the ringing?'],
      ['lay-review-reference-pin', 'Can converter reference current reach its local capacitor without crossing a digital supply return?'],
      ['lay-review-sense-ground', 'Where do the regulator’s quiet reference return and its high-current output return meet?'],
    ],
  },
  {
    stage: 'PCB layout', title: 'Layer stack and return continuity', existingIds: ['layout-return'],
    prototype: [
      ['lay-review-ref-plane', 'Which continuous copper layer references each critical signal for its full route?'],
      ['lay-review-plane-slot', 'At a plane slot, cutout or connector void, where would the return current actually flow?'],
      ['lay-review-transition', 'When a signal changes routing layers, what nearby path connects its two reference structures?'],
    ],
    productionOnly: [
      ['lay-review-pour-island', 'After repouring, are narrow ground islands connected by enough copper to carry their expected return?'],
      ['lay-review-stack-order', 'Does the routing tool use the dielectric distances and copper finishes agreed with the fabricator?'],
      ['lay-review-via-fence', 'Where board-edge shielding is required, do gaps in the stitching coincide with connectors or cutouts?'],
      ['lay-review-antipad', 'Do adjacent via clearances combine into a slot across a critical reference plane?'],
      ['lay-review-coplanar', 'Is a grounded guard or coplanar pour connected along its length so that it acts as the intended reference?'],
      ['lay-review-plane-neck', 'Measure the narrowest remaining reference-plane bridge across a dense via field.', 'mm'],
    ],
  },
  {
    stage: 'PCB layout', title: 'Digital routing and timing', existingIds: ['layout-skew'],
    prototype: [
      ['lay-review-pair-flow', 'Follow both legs of a differential pair through each breakout. Where do they separate or take different via paths?'],
      ['lay-review-stub', 'Does a clock or fast bus branch leave a long unused path to a connector or test pad?'],
      ['lay-review-term-place', 'Is the series or end termination at the correct end of the actual routed line?'],
    ],
    productionOnly: [
      ['lay-review-impedance', 'Does the routed width and gap use the target impedance for this specific layer and reference plane?'],
      ['lay-review-package-delay', 'When checking timing, have package and connector delays been accounted for alongside board trace delays?'],
      ['lay-review-lane-swap', 'For each intentional lane swap, can the receiver and its configuration support the routed mapping?'],
      ['lay-review-parallel-run', 'Which long neighboring routes could couple clock edges into a quiet or asynchronously sampled line?'],
      ['lay-review-meander', 'Does the routing geometry of a length-tuning section undermine the delay it is meant to add?'],
      ['lay-review-via-stub', 'On a high-speed layer change, what unused length of plated barrel remains beyond the signal connection?', 'mm'],
    ],
  },
  {
    stage: 'PCB layout', title: 'Power distribution and heating', existingIds: ['layout-width'],
    prototype: [
      ['lay-review-feed-neck', 'Follow the supply from inlet to load. Do relief spokes, fuse pads or short necks set the limiting cross-section?'],
      ['lay-review-via-array', 'At a power-layer transition, how is current distributed among the vias and the copper feeding them?'],
      ['lay-review-shunt', 'Do the two sense tracks leave the resistor at its sense points rather than from the load-current copper?'],
    ],
    productionOnly: [
      ['lay-review-drop', 'What voltage drop is expected across the complete supply and return path at maximum design current?', 'mV'],
      ['lay-review-connector-spread', 'If contacts are paralleled, does the copper approach allow all contacts to share current?'],
      ['lay-review-heat-pad', 'Is the exposed-pad copper tied to the intended heat-spreading layers through the chosen via structure?'],
      ['lay-review-thermal-relief', 'Can thermally relieved power pins carry their assigned current through the actual spoke geometry?'],
      ['lay-review-temp-sensor', 'Is the temperature sensor coupled to the object it measures or to an unintended nearby heat source?'],
      ['lay-review-heat-exit', 'Where does heat leave a buried copper spreader after it reaches the board edge or mounting hardware?'],
    ],
  },
  {
    stage: 'PCB layout', title: 'Sensitive analog and radio', existingIds: [],
    prototype: [
      ['lay-review-input-loop', 'Trace the sensor signal and its return as a pair. Where can load or digital return current enter that loop?'],
      ['lay-review-xtal-loop', 'Do the crystal and load capacitors form short connections to the oscillator pins and their reference?'],
      ['lay-review-adc-driver', 'Is the ADC input reservoir capacitor close enough to return sampling pulses locally?'],
    ],
    productionOnly: [
      ['lay-review-kelvin', 'Do both sides of a low-level differential measurement sample the intended points independently?'],
      ['lay-review-guard', 'If a high-impedance node needs a guard, is the guard connected to its intended potential on every layer?'],
      ['lay-review-rf-launch', 'At the RF connector launch, does the reference connection continue cleanly from cable shield to board?'],
      ['lay-review-antenna', 'Compare the antenna keepout with copper, components and mechanical metal on every relevant layer.'],
      ['lay-review-analog-clock', 'Where do high-edge-rate clocks run broadside to low-level analog traces on adjacent layers?'],
      ['lay-review-filter-order', 'From the external signal pin inward, does the physical route encounter protection and filtering in the intended order?'],
    ],
  },
  {
    stage: 'PCB layout', title: 'Copper, holes and mask', existingIds: ['layout-gap'],
    prototype: [
      ['lay-review-hole-edge', 'What finished copper annulus remains around a selected small drill at the allowed registration offset?', 'mm'],
      ['lay-review-copper-edge', 'Measure copper setback at the nearest routed edge, including internal layers and cutouts.', 'mm'],
      ['lay-review-mask-pad', 'Does mask expansion expose an unintended neighboring track or copper island?'],
    ],
    productionOnly: [
      ['lay-review-slot-tool', 'Can the shop’s routing tool produce the specified internal slot width and corner shape?'],
      ['lay-review-mask-web', 'Measure the narrowest mask strip between openings on the finest-pitch footprint.', 'mm'],
      ['lay-review-via-pad', 'Where a via sits in a solderable land, does the fabrication treatment match the assembly process?'],
      ['lay-review-plane-clear', 'Do unplated slots and holes clear copper on internal layers as well as outer layers?'],
      ['lay-review-paste', 'For a large exposed pad, does the paste aperture arrangement suit the assembler’s stencil process?'],
      ['lay-review-aspect', 'Does the most demanding plated drill fit the shop’s capability for the chosen board thickness?'],
    ],
  },
  {
    stage: 'PCB layout', title: 'Assembly and identification', existingIds: ['layout-marks'],
    prototype: [
      ['lay-review-silk-pad', 'Does the final mask-to-legend clipping leave each important marking recognizable?'],
      ['lay-review-pin-one', 'Can the assembler distinguish pin one on the unpopulated board and inspect it after the part is fitted?'],
      ['lay-review-courtyard', 'Do the largest component bodies and leads fit side by side within their tolerance envelopes?'],
    ],
    productionOnly: [
      ['lay-review-rework', 'Can a rework nozzle reach a replaceable part without striking a nearby connector?'],
      ['lay-review-tombstone', 'For small two-terminal parts, are the two pad connections likely to heat at similar rates during soldering?'],
      ['lay-review-fiducials', 'Can the assembly camera see each required fiducial with the panel rails and tooling in place?'],
      ['lay-review-panel-edge', 'Are components near a separation line clear of the stresses and tool path used for depaneling?'],
      ['lay-review-variant-mark', 'Can a technician distinguish fitted variants using a visible board marking or label location?'],
      ['lay-review-hidden-joint', 'For joints hidden under packages, has the layout provided access or geometry for the intended inspection method?'],
    ],
  },
  {
    stage: 'PCB layout', title: 'Test access and service', existingIds: ['layout-access'],
    prototype: [
      ['lay-review-ground-clip', 'Can a probe reach a local return beside the fast signal or rail it will measure?'],
      ['lay-review-test-contact', 'Can the chosen probe tip contact each test pad without touching adjacent copper?'],
      ['lay-review-program-plug', 'Can the programming connector be mated with the board mounted in its intended fixture?'],
    ],
    productionOnly: [
      ['lay-review-pogo', 'Do fixture probe positions use the same origin and orientation as the board’s tooling holes?'],
      ['lay-review-probe-force', 'Where does the fixture support the PCB against probe force under sensitive packages?'],
      ['lay-review-live-adjust', 'Is there tool clearance around adjustment points without crossing exposed supply conductors?'],
      ['lay-review-test-side', 'Can every point assigned to a single-sided fixture be contacted from that side on the assembled board?'],
      ['lay-review-rf-probe', 'Does the RF probe footprint provide the ground contacts required by the actual probe geometry?'],
      ['lay-review-test-label', 'Can someone using the test plan find each named test pad on the manufactured board?'],
    ],
  },
  {
    stage: 'PCB layout', title: 'Connectivity and release checks', existingIds: ['layout-drc'],
    prototype: [
      ['lay-review-ratsnest', 'After the final copper refill, are any apparent connections made only by a sliver of copper?'],
      ['lay-review-netlist-compare', 'Does a connectivity comparison between released artwork and the approved netlist find an open or unintended connection?'],
      ['lay-review-rule-scope', 'Pick a constrained net and inspect the rule actually applied to its narrowest or closest feature.'],
    ],
    productionOnly: [
      ['lay-review-exception', 'For each waived layout violation, does the waiver still point to the reviewed object at this revision?'],
      ['lay-review-orphan', 'After deleting or moving parts, are there leftover vias, trace stubs or copper shapes with obsolete net assignments?'],
      ['lay-review-axis', 'Do the drill, copper and placement exports overlay using the same datum and bottom-side convention?'],
      ['lay-review-zone-order', 'Have competing copper pours resolved in the intended priority around narrow clearances?'],
      ['lay-review-variant-output', 'Does the assembly output for this variant agree with which footprints are fitted and which stay empty?'],
      ['lay-review-last-eco', 'Since the previous release, can each changed region in the copper comparison be traced to an intended edit?'],
    ],
  },
];
