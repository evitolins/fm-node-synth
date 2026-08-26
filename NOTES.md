
# Notes

## UI/UX
- [x] "Add" node
  - [x] should allow for >=2 inputs
- [ ] "Envelope" node
  - [ ] should have optional output built in to show it's curve
  - [x] can we add any smoothness to the  curve transitions? (aka less linear)
- [ ] "Synth out" node
  - [ ] Purpose and functionality of "channel" parameter is not clear
- [ ] "Sine" and "Square" nodes
  - [ ] for now, keep the original nodes for backward compatibility
  - [ ] create a new single "wave" node (sine, square, triangle, sawtooth, etc). Choose type via integer parameter.  
  - [ ] parameters like duty, may only unique to specific wave types
  - [ ] add graphic buttons to set the wave type parameter quickly
  - [ ] phase parameter should be applicable to all waves I believe
  - [ ] how can we offset the generated wave in time -- away from the X-axis = 0?

- [ ] "MIDI note" node
  - [ ] should have a button to trigger a MIDI note (only when MIDI input is not established)
- [x] "MIDI CC" node 
  - [x] should preserve last value set by CC, even when a MIDI controller is not active
- [x] "Multiply" node
  - [x] should display values, and allow for manual values, along with inputs
- [ ] "Output" node
  - [ ] rename to "waveform" or "preview"?
  - [x] add a y-axis 0 value marker
  - [x] add "center" or "reset" button
  - [x] toggle on/off view of each input
  - [x] add fullscreen mode with a MIDI CC value overlay

- [x] Issue: Wire does not visually align to a "MIDI CC" node's outputs pink dot
- [ ] Feature: Allow hover behavior on node connection curve
  - [ ] Hovering over an input or output should highlight the connected wires
  - [ ] click select wires
  - [ ] allow deleting wires based on selection
- [ ] Feature: Consider possibility for intentional feedback behavior
  - [ ] Allow input -> output wiring

- [x] Feature: Add Duplicate node
- [ ] Refine: Color code node colors, clarifying between inputs and outputs
- [ ] Refine: Color code node inputs/outputs, clarifying between audio vs note
- [x] Refine: Color code nodes by category (generator/MIDI/math/shaping/output) instead of one arbitrary color per type
- [x] Feature: Collapsible sidebar listing all node types, grouped by category (replaces floating toolbar)

- [ ] Feature: MIDI CC "sets" - because my MIDI controller only has 8 knobs, I want to be able to switch what nodes I'm manipulating, without the need to rewire.
  - [ ] possibly a MIDI CC group node
  - [ ] maybe a generic "switch" node could be useful
- [x] Refine: MIDI channel parameter should be an integer only
- [ ] Feature: MIDI consider "keyboard" node
- [ ] Feature: MIDI consider adding MIDI record, playback, loop

- [ ] Node Viewport
  - [ ] Add "grouping" option
  - [x] Add pan feature
  - [ ] Add zoom feature
  - [ ] Add layout cleanup function

- [ ] Presets dropdown - leverage local storage
  - [ ] save preset
  - [ ] remove current preset

### New node types
Effects nodes
- [ ] reverb
- [ ] delay
- [ ] compressor
- [ ] pan
- [ ] gain (maybe not)
- [ ] low pass
- [ ] high pass
- [ ] mixer (2 inputs, one blend channel)

Util nodes
- [x] clamp
- [x] remap
- [ ] limit
- [x] round/floor/ceil
- [ ] abs



## Code

- [x] "useMidiSynth" and "useAudioOut" hooks are almost identical. we should consider consolidating code to share all overlapping logic
- [x] add Github action to deploy app using Github pages