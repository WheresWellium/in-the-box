# Three.js Interactive Game Menu Sandbox
## Master Technical Design and Architecture Document — Phases 1–16

**Document status:** Consolidated master architecture
**Scope:** Product definition, runtime architecture, persistence, assets, presentation, authoring, quality, deployment, and client delivery
**Primary implementation direction:** Next.js 16, React 19, TypeScript, Three.js 0.186, React Three Fiber 9.8, Zustand 5.0, Zod 4.6
**Primary experience:** Reusable 3D game-menu, home-screen, character-selection, map-selection, and client-presentation experiences

---

## Table of Contents

1. [Executive Summary](#1-executive-summary)
2. [Foundational Architecture Rules](#2-foundational-architecture-rules)
3. [Phase 1 — Master Project Charter](#3-phase-1--master-project-charter)
4. [Phase 2 — Client Use Cases and Experience Requirements](#4-phase-2--client-use-cases-and-experience-requirements)
5. [Phase 3 — Screen Catalog and Template Requirements](#5-phase-3--screen-catalog-and-template-requirements)
6. [Phase 4 — Three.js Runtime Architecture](#6-phase-4--threejs-runtime-architecture)
7. [Phase 5 — Runtime Contracts, State Machines, and Event Schemas](#7-phase-5--runtime-contracts-state-machines-and-event-schemas)
8. [Phase 6 — Project, Content, Screen, and Asset Schemas](#8-phase-6--project-content-screen-and-asset-schemas)
9. [Phase 7 — Persistence, Save Slots, Snapshots, and Migration](#9-phase-7--persistence-save-slots-snapshots-and-migration)
10. [Phase 8 — Asset Pipeline, Budgets, and Runtime Loading](#10-phase-8--asset-pipeline-budgets-and-runtime-loading)
11. [Phase 9 — UI, Scene Composition, and Screen Templates](#11-phase-9--ui-scene-composition-and-screen-templates)
12. [Phase 10 — Input, Interaction, Camera, and Navigation](#12-phase-10--input-interaction-camera-and-navigation)
13. [Phase 11 — Animation, Transitions, Effects, and Presentation](#13-phase-11--animation-transitions-effects-and-presentation)
14. [Phase 12 — Audio and Audiovisual Presentation](#14-phase-12--audio-and-audiovisual-presentation)
15. [Phase 13 — Accessibility, Responsiveness, and Device Adaptation](#15-phase-13--accessibility-responsiveness-and-device-adaptation)
16. [Phase 14 — Authoring Tools and Client Presentation Production](#16-phase-14--authoring-tools-and-client-presentation-production)
17. [Phase 15 — Testing, QA, Visual Regression, and Release Confidence](#17-phase-15--testing-qa-visual-regression-and-release-confidence)
18. [Phase 16 — Deployment, Hosting, Observability, Rollback, and Client Delivery](#18-phase-16--deployment-hosting-observability-rollback-and-client-delivery)
19. [End-to-End Architecture](#19-end-to-end-architecture)
20. [Implementation Roadmap](#20-implementation-roadmap)
21. [Master Acceptance Checklist](#21-master-acceptance-checklist)
22. [Open Decisions](#22-open-decisions)

---

## 1. Executive Summary

This project is a reusable Three.js interactive presentation sandbox for creating polished, game-like interfaces for clients. Its center of gravity is not a general-purpose game engine. It is a focused production system for building:

- immersive home screens;
- game-menu interfaces;
- character-selection screens;
- map and world-selection screens;
- object, product, or vehicle selection;
- detail and preview screens;
- interactive galleries and portfolio presentations;
- guided cinematic showcases;
- reusable client presentation experiences.

The system combines a schema-driven content model with reusable screen templates, a typed runtime, Three.js scene composition, semantic UI, input normalization, deterministic persistence, optimized assets, quality gates, and reproducible delivery.

The architecture separates five concerns:

```text
Authored intent
    ↓
Validated project and content
    ↓
Runtime state and semantic commands
    ↓
UI and Three.js presentation
    ↓
Tested, packaged, observable client delivery
```

The most important invariant is:

> A client-facing presentation must be reproducible from validated authored intent and a known release artifact.

The system must preserve the distinction between:

```text
authored state       = serializable creative intent
runtime state        = derived scene, GPU, animation, audio, and layout state
editor state         = temporary authoring and preview state
release state        = identified, validated, immutable delivery state
```

---

## 2. Foundational Architecture Rules

### 2.1 Layering

Enforce downward-only imports:

```text
L0 Kernel       → contracts, primitives, errors, schemas
L1 Systems      → runtime services and orchestration
L2 Templates    → screen templates and composition
L3 Content      → project and client content
L4 App Shell    → routes, providers, editor, deployment-facing UI
```

A lower layer must never import from a higher layer.

### 2.2 Barrel import surfaces

Every module exposes a barrel `index.ts`. Consumers import from the barrel rather than reaching into internal files. This keeps module boundaries explicit and allows implementations to change without spreading internal paths through the project.

### 2.3 Validation

Zod is the validation boundary for:

- project documents;
- screen definitions;
- content records;
- asset manifests;
- theme definitions;
- camera presets;
- transitions;
- persistence records;
- release metadata;
- environment configuration.

Validation occurs at ingestion, persistence, migration, build, and deployment boundaries.

### 2.4 Asset discipline

All runtime assets pass through a controlled pipeline. GLB assets are processed through `gltf-transform` with Draco and KTX2 strategies where appropriate, then checked against strict budgets and registered in a manifest.

The hero GLB budget is defined as no more than 5 MB unless a project explicitly establishes a different approved budget.

### 2.5 Authored versus derived state

Persist:

- parameters;
- selections;
- seeds;
- configuration;
- content references;
- presentation intent;
- accessibility metadata;
- authored camera and transition settings.

Regenerate:

- Three.js objects;
- GPU buffers;
- decoded textures;
- animation mixers;
- audio nodes;
- layout calculations;
- temporary loading state;
- device-specific runtime state.

### 2.6 Determinism

Where reproducibility matters, support:

- explicit seeds;
- deterministic serialization;
- controlled time;
- stable project snapshots;
- known device profiles;
- known quality profiles;
- identifiable release artifacts.

### 2.7 No direct raw-input control

Raw keyboard, pointer, touch, controller, or assistive-technology events never directly mutate the scene, camera, or route. They are normalized into typed semantic commands, evaluated by guards, and applied through state machines.

---

## 3. Phase 1 — Master Project Charter

### Purpose

Establish the product identity, scope, creative direction, boundaries, and success criteria before detailed implementation.

### Product definition

The sandbox is a reusable Three.js system for creating polished, interactive, game-like client experiences. It should make it possible to build a project, save it like a game save, reopen it, change projects, create variations, and present approved results to clients.

### Primary users

- creative directors;
- designers;
- technical artists;
- developers;
- interaction designers;
- client reviewers;
- presenters and showcase operators.

### Primary product outcomes

The system should enable a user to:

1. create or open a project;
2. configure a visual theme;
3. choose a screen template;
4. assign optimized assets;
5. compose a Three.js scene;
6. configure UI, camera, motion, audio, and interaction;
7. save work into named slots and snapshots;
8. preview across device and accessibility profiles;
9. share a controlled review presentation;
10. package and deliver a reproducible client experience.

### Boundaries

The first product should not become:

- a full game engine;
- an unrestricted 3D modeling tool;
- a replacement for DCC software;
- an ungoverned visual scripting environment;
- an asset marketplace;
- a general-purpose production management platform.

It should instead provide a strong reusable foundation for interactive 3D menus and presentation screens.

### Initial success criteria

- A polished home screen can be built from configuration.
- A character-selection screen can display and select 3D subjects.
- A map-selection screen can preview available content.
- Project work can be saved and reopened.
- Multiple projects and save slots can coexist.
- Missing assets fail safely.
- The interface works with keyboard and pointer input first, with touch and controller support designed into the contracts.
- Client review builds are identifiable and reproducible.

### Core principle

> Build a focused presentation system with game-like interaction, not an unfocused engine for every possible experience.

---

## 4. Phase 2 — Client Use Cases and Experience Requirements

### Purpose

Define the client problems the sandbox solves and the quality of experience each presentation must provide.

### Primary use cases

#### Home screen

A visual entry point that establishes identity, mood, navigation, and hierarchy. It may contain a hero subject, ambient scene, primary navigation, contextual content, and a clear path into selection or exploration.

#### Character selection

A screen where users inspect, compare, focus, rotate, preview, and select characters or comparable subjects. It requires clear selected, unavailable, loading, and confirmation states.

#### Map or world selection

A screen where users browse environments, destinations, levels, or worlds. It may use camera travel, environmental previews, map cards, atmospheric transitions, and availability rules.

#### Object, product, or vehicle selection

A reusable selection pattern for client work involving products, vehicles, equipment, collectibles, or portfolio objects.

#### Gallery and portfolio presentation

A structured presentation of projects or assets with controlled navigation, detail views, and optional cinematic composition.

#### Guided cinematic experience

A controlled sequence of scenes, camera moments, transitions, effects, and audio cues designed for presentation rather than open-ended exploration.

### Experience requirements

Each use case should define:

- user intent;
- screen purpose;
- primary action;
- alternative actions;
- content required;
- asset requirements;
- loading behavior;
- error behavior;
- accessibility path;
- responsive behavior;
- client customization points;
- completion criteria.

### Client value

The sandbox must reduce repeated implementation of:

- camera framing;
- selection behavior;
- screen navigation;
- asset loading;
- project persistence;
- preview configuration;
- presentation transitions;
- client review packaging.

### Prioritization

The first milestone should focus on:

```text
Project Launcher
    ↓
Home Screen
    ↓
Character Selection
    ↓
Map Selection
```

Gallery, product selection, guided cinematic presentations, and additional templates follow on the same contracts.

---

## 5. Phase 3 — Screen Catalog and Template Requirements

### Purpose

Define a reusable vocabulary of screen templates instead of building one monolithic conditional scene.

### Screen catalog

The catalog includes:

1. Project Launcher
2. Home Screen
3. Character Selection
4. Map Selection
5. Object or Product Selection
6. Detail Screen
7. Interactive Gallery
8. Portfolio Showcase
9. Customization Screen
10. Guided Presentation
11. Loading Screen
12. Error Screen
13. Recovery Screen

### Template responsibilities

A template defines:

- structural layout;
- semantic UI regions;
- scene composition regions;
- asset groups;
- camera policy;
- interaction bindings;
- state transitions;
- readiness policy;
- fallback policy;
- transition policy;
- accessibility metadata;
- responsive composition rules.

A template does not own:

- arbitrary persistence logic;
- hidden global state;
- direct asset paths;
- uncontrolled input handling;
- client-specific branching scattered through runtime code.

### Shared template capabilities

Templates should reuse:

- selection models;
- focus management;
- camera presets;
- loading indicators;
- detail panels;
- confirmation flows;
- transition choreography;
- audio buses;
- accessibility announcements;
- fallback components;
- quality policies.

### Template quality criteria

A template is acceptable when it is:

- content-configurable;
- responsive;
- keyboard-operable;
- asset-failure tolerant;
- visually testable;
- performance measurable;
- reusable across client projects;
- isolated from unrelated templates.

---

## 6. Phase 4 — Three.js Runtime Architecture

### Purpose

Define the runtime that loads validated content, mounts screen templates, composes UI and Three.js scenes, and coordinates state, assets, camera, animation, audio, and navigation.

### Runtime flow

```text
Validated Content
    ↓
Screen Template
    ↓
Shared Runtime Systems
    ↓
R3F Scene Composition
    ↓
Three.js Render Loop
    ↓
Interactive Client Experience
```

### Runtime layers

#### Kernel

Contains:

- types;
- schemas;
- IDs;
- result types;
- errors;
- event contracts;
- command contracts;
- capability types;
- serialization primitives.

#### Systems

Contains:

- project runtime;
- screen registry;
- input system;
- navigation;
- camera controller;
- asset manager;
- animation director;
- audio director;
- accessibility model;
- responsive layout;
- persistence adapter;
- diagnostics;
- performance instrumentation.

#### Templates

Contains reusable screen compositions:

- launcher;
- home;
- character selection;
- map selection;
- detail;
- gallery;
- presentation;
- loading;
- error;
- recovery.

#### App shell

Contains:

- routes;
- providers;
- editor shell;
- preview shell;
- client showcase shell;
- deployment-facing entry points.

### React and Three.js boundary

React owns:

- semantic UI;
- document structure;
- menus;
- panels;
- focus;
- content projection;
- route-level composition.

Three.js/R3F owns:

- scene graph;
- meshes;
- materials;
- lights;
- cameras;
- animation objects;
- render-loop behavior;
- GPU-facing resources.

Shared runtime systems coordinate both views through typed state and semantic events.

### Runtime lifecycle

```text
load project
  → validate
  → normalize
  → resolve screen
  → request asset groups
  → mount semantic shell
  → mount scene
  → establish readiness
  → accept input
  → transition
  → dispose ownership
```

### Runtime milestone

The first runtime must load a validated project, mount a configurable hero scene, support home-screen navigation, select a character, transition between screens, save authored selections, recover from basic failures, and remain within a defined performance profile.

---

## 7. Phase 5 — Runtime Contracts, State Machines, and Event Schemas

### Purpose

Define the typed communication model connecting user intent, state transitions, semantic events, runtime effects, and persistence.

### Canonical event flow

```text
Raw Input
    ↓
Normalized Command
    ↓
Validated State Transition
    ↓
Typed Semantic Event
    ↓
System Effects
    ↓
Optional Authored-State Change
    ↓
Validated Save
```

### Commands

Commands express intent, such as:

- navigate forward;
- navigate backward;
- move focus;
- select item;
- rotate preview;
- confirm selection;
- cancel;
- open details;
- close details;
- retry asset;
- change quality;
- toggle audio;
- reset presentation.

Commands must be validated before state mutation.

### State machines

State machines govern:

- application lifecycle;
- screen lifecycle;
- selection lifecycle;
- asset readiness;
- navigation;
- camera mode;
- transition status;
- save status;
- audio readiness;
- error and recovery.

Every state machine must define:

- states;
- valid events;
- guards;
- effects;
- terminal states;
- cancellation rules;
- re-entry rules;
- failure states;
- reset behavior.

### Semantic events

Events communicate meaning rather than implementation details:

- screen entered;
- screen ready;
- focus changed;
- item highlighted;
- item selected;
- item confirmed;
- asset ready;
- asset failed;
- transition started;
- transition completed;
- save started;
- save completed;
- save failed;
- audio cue requested;
- fallback activated.

### Event rules

Events should be:

- typed;
- versionable;
- serializable where useful;
- attributable to a screen or project;
- safe to log;
- independent of mesh internals;
- distinguishable from commands.

### Error model

Errors should distinguish:

- invalid authored content;
- unavailable asset;
- malformed asset;
- unsupported capability;
- transition rejection;
- persistence failure;
- renderer failure;
- audio failure;
- network failure;
- unknown runtime failure.

The system should prefer explicit degraded states over silent failure.

---

## 8. Phase 6 — Project, Content, Screen, and Asset Schemas

### Purpose

Define the serializable authored language consumed by templates and runtime systems.

### Project document

A project document may contain:

```text
project identity
schema version
project metadata
theme reference
screen collection
navigation graph
content collections
asset references
camera presets
transition presets
audio configuration
accessibility metadata
responsive policies
quality profile
save metadata
```

### Content records

Content records represent reusable entities such as:

- characters;
- maps;
- worlds;
- products;
- vehicles;
- portfolio items;
- gallery entries;
- detail content.

Each record should support:

- stable ID;
- display name;
- description;
- availability state;
- asset references;
- preview data;
- accessibility text;
- tags or categories;
- presentation settings.

### Screen definitions

A screen definition references:

- template ID;
- screen ID;
- content source;
- asset groups;
- camera policy;
- interaction bindings;
- readiness policy;
- fallback policy;
- transition policy;
- accessibility metadata;
- responsive rules.

### Asset references

Authored content references asset IDs and roles, not arbitrary runtime file paths. Asset roles may include:

- hero model;
- preview model;
- thumbnail;
- fallback image;
- environment;
- texture;
- animation;
- audio cue;
- ambient track.

### Schema pipeline

```text
Project Document
    ↓
Primitive and Domain Validation
    ↓
Reference Validation
    ↓
Normalization
    ↓
Runtime-Ready Project
    ↓
Screen Templates and Systems
```

### Unknown fields and extensions

The schema system should support controlled extension namespaces for client-specific data while preserving validation of core fields. Unknown core fields must not silently alter runtime behavior.

### Central boundary

The authored schema contains serializable intent. It does not contain live Three.js objects, GPU resources, animation mixers, audio nodes, or other runtime objects.

---

## 9. Phase 7 — Persistence, Save Slots, Snapshots, and Migration

### Purpose

Make the sandbox behave like a creative tool with game-like save slots, durable authored state, recovery, and version migration.

### Persistence lifecycle

```text
Working Copy
    ↓
Dirty Tracking
    ↓
Schema Validation
    ↓
Deterministic Serialization
    ↓
Atomic Revision Commit
    ↓
Save Slot Update
    ↓
Optional Snapshot
```

### Save slots

A save slot should identify:

- project ID;
- slot ID;
- current revision;
- display name;
- created time;
- updated time;
- preview metadata;
- migration status;
- recovery status.

### Autosave

Autosave protects recent authored intent. It must not silently replace a named milestone snapshot. Autosave records should be distinguishable from approved snapshots and should have an explicit retention policy.

### Snapshots

Snapshots are immutable representations of authored project state at a meaningful point. They support:

- milestones;
- client review;
- comparison;
- release candidates;
- rollback;
- experimentation;
- recovery.

### Atomic writes

Persistence must avoid half-written project state. Use deterministic serialization, temporary write boundaries, integrity checks, and atomic commit semantics appropriate to the selected storage adapter.

### Load lifecycle

```text
Save Slot
    ↓
Current Revision
    ↓
Integrity Verification
    ↓
Schema Detection
    ↓
Migration
    ↓
Validation
    ↓
Normalization
    ↓
Runtime Regeneration
    ↓
Screen Mount
```

### Migration

Migrations must be:

- explicit;
- ordered;
- deterministic;
- testable;
- reversible where practical;
- recorded in project metadata.

A migrated project should be validated before it is mounted. Auto-saving a migrated result should require a defined policy rather than being an accidental side effect.

### Recovery

The system should support recovery from:

- interrupted writes;
- invalid current revisions;
- stale autosaves;
- missing optional assets;
- unsupported schema versions;
- partially completed transitions.

### Persistence rule

> Save authored intent and regenerate derived runtime state when reopening.

---

## 10. Phase 8 — Asset Pipeline, Budgets, and Runtime Loading

### Purpose

Convert creative source files into reliable, optimized, manifest-tracked runtime assets.

### Asset pipeline

```text
Source Asset
    ↓
Inspection
    ↓
Normalization
    ↓
gltf-transform Processing
    ↓
Draco / KTX2 Optimization
    ↓
Budget Validation
    ↓
Manifest Generation
    ↓
Runtime Registration
    ↓
Priority Loading
    ↓
Progressive Mounting
    ↓
Cache Reuse
    ↓
Reference-Counted Disposal
```

### Processing requirements

Validate:

- file type;
- dimensions;
- mesh count;
- material count;
- animation count;
- texture format;
- compression;
- naming;
- license metadata;
- dependency completeness;
- runtime compatibility.

### Budget categories

Budgets may apply to:

- file size;
- decoded memory;
- texture dimensions;
- mesh count;
- material count;
- draw calls;
- animation data;
- total screen payload;
- startup payload;
- optional enhancement payload.

### Asset manifest

Each processed asset should have:

- stable asset ID;
- source identity;
- processed identity;
- runtime path or URL;
- type;
- size metadata;
- compression metadata;
- license metadata;
- fallback reference;
- validation status;
- owning project or shared namespace.

### Runtime loading

A screen requests semantic asset groups. The asset system resolves the groups, schedules them by priority, deduplicates requests, decodes and validates outputs, mounts them into the template, and releases resources when ownership ends.

Priority classes should distinguish:

```text
required for semantic readiness
required for primary presentation
important enhancement
optional ambient content
```

### Failure behavior

When an optional asset fails, preserve the essential experience. When a required asset fails, show a meaningful fallback or recovery state rather than hanging indefinitely.

### Resource lifecycle

Every Three.js resource must have an ownership boundary and disposal path for:

- geometries;
- materials;
- textures;
- render targets;
- animation mixers;
- audio resources;
- event listeners;
- loaders;
- subscriptions.

---

## 11. Phase 9 — UI, Scene Composition, and Screen Templates

### Purpose

Define how semantic UI and Three.js scenes form two coordinated views of one typed screen state.

### Screen architecture

```text
Project Content
    ↓
Validated Screen Definition
    ↓
Template Registry
    ↓
Screen Template
    ├── UI Composition
    ├── Three.js Composition
    ├── Camera Configuration
    ├── Asset Groups
    ├── Interaction Bindings
    ├── Readiness Policy
    └── Transition Policy
         ↓
Typed Interaction Bridge
         ↓
Shared Runtime State
         ↓
UI and Scene Projections
```

### UI layer

The UI layer owns:

- headings;
- navigation;
- cards;
- selection labels;
- details;
- status messages;
- loading states;
- error and recovery controls;
- focus order;
- semantic roles;
- client-facing controls.

### Scene layer

The scene layer owns:

- hero composition;
- environmental context;
- models;
- materials;
- lights;
- camera;
- spatial selection cues;
- scene-level effects;
- controlled ambient motion.

### Interaction bridge

The interaction bridge connects semantic UI and scene interaction to shared commands. A 3D object is not itself the source of truth for selection. The selection state belongs to the runtime model and is projected into both UI and scene.

### Readiness policy

Each template defines what is required before it becomes interactive. Semantic UI should not be blocked by optional visual enhancements.

### Scene ownership

Every screen defines which systems and resources it owns. On screen exit, ownership is transferred or disposed explicitly.

### Composition rule

> The UI and 3D scene are not separate applications; they are coordinated projections of one typed screen state.

---

## 12. Phase 10 — Input, Interaction, Camera, and Navigation

### Purpose

Provide a consistent interaction foundation across keyboard, pointer, touch, controller, and assistive technology paths.

### Input flow

```text
Input Adapter
    ↓
Normalized Input
    ↓
Ownership and Interaction Resolver
    ↓
Typed Command
    ↓
State-Machine Guard
    ↓
State Transition
    ├── Camera Effect
    ├── Selection Effect
    ├── Asset Effect
    ├── UI Projection
    └── Navigation Effect
         ↓
Typed Event and Diagnostics
```

### Input adapters

Adapters may translate:

- keyboard events;
- pointer events;
- touch gestures;
- controller buttons and axes;
- assistive-technology activation;
- editor interaction events.

Different raw inputs should converge on the same semantic command when they express the same intent.

### Interaction ownership

The runtime must resolve whether an input belongs to:

- global navigation;
- current screen;
- focused control;
- modal dialog;
- 3D preview;
- editor tool;
- presentation mode.

### Camera architecture

```text
Camera Configuration
    +
Camera Mode
    +
Camera Intent
    ↓
Camera Controller
    ↓
Constraints and Interpolation
    ↓
Three.js Camera Pose
```

Camera behavior should be reusable through presets and intents such as:

- home hero;
- item focus;
- detail focus;
- map overview;
- map destination;
- reset;
- responsive fallback;
- reduced-motion focus.

### Navigation architecture

```text
Navigation Intent
    ↓
Route Resolution
    ↓
Guard Evaluation
    ↓
Transition Preparation
    ↓
Screen Lifecycle Change
    ↓
Stack Commit
    ↓
New Screen Ready or Degraded
```

### Interaction rule

> Raw input never directly controls the scene, camera, or route. It becomes an authorized semantic command first.

---

## 13. Phase 11 — Animation, Transitions, Effects, and Presentation

### Purpose

Create expressive but controllable motion that communicates state without becoming a correctness dependency.

### Presentation architecture

```text
Authored Presentation Intent
    ↓
Presentation Director
    ├── Animation System
    ├── UI Motion System
    ├── Camera Presentation
    ├── Transition System
    └── Effects System
         ↓
Presentation Clock + Policies
    ├── reduced motion
    ├── quality profile
    ├── visibility pause
    └── deterministic test time
         ↓
Visible UI and Three.js Result
         ↓
Completion, Cancellation, Diagnostics, Cleanup
```

### Transition lifecycle

```text
Transition Request
    ↓
Prepare
    ↓
Lock Input
    ↓
Exit Source
    ↓
Commit Handoff
    ↓
Mount Target
    ↓
Enter Target
    ↓
Unlock Input
    ↓
Complete or Degrade
```

### Animation categories

- UI entrance and exit;
- selection emphasis;
- camera movement;
- model reveal;
- ambient motion;
- loading progress;
- scene transition;
- confirmation feedback;
- environmental effects;
- presentation timeline cues.

### Motion policies

Motion must support:

- default motion;
- reduced motion;
- skipped motion;
- interrupted motion;
- paused motion;
- deterministic test time;
- quality-aware effects.

### Effects

Effects should be layered and budgeted:

- lighting changes;
- particles;
- post-processing;
- atmosphere;
- selection outlines;
- emissive cues;
- camera shake only where appropriate;
- controlled screen-space effects.

### Central rule

> Motion communicates state, but the application must remain correct when motion is shortened, skipped, interrupted, or disabled.

---

## 14. Phase 12 — Audio and Audiovisual Presentation

### Purpose

Define audio as a coordinated presentation system that reinforces interaction and state without becoming required for comprehension or operation.

### Audio architecture

```text
Authored Audio Intent
    ↓
Audio Policy
    ├── master volume
    ├── bus routing
    ├── mute state
    ├── reduced audio
    ├── autoplay policy
    └── accessibility policy
         ↓
Audio Runtime
    ├── playback
    ├── fades
    ├── crossfades
    ├── spatial emitters
    └── listener synchronization
         ↓
Audio Event, Diagnostic, or Cleanup
```

### Audio categories

- menu navigation;
- focus changes;
- selection emphasis;
- confirmation;
- cancellation;
- error and warning;
- ambient environment;
- screen music;
- transition stingers;
- spatial preview cues;
- optional voice-ready hooks.

### Audiovisual synchronization

```text
Semantic Event or Presentation Marker
    ├── UI response
    ├── Three.js animation
    ├── camera response
    ├── visual effect
    └── audio cue
```

Audio should attach to semantic events or presentation markers rather than arbitrary component internals.

### Audio failure behavior

The system must remain functional when:

- audio is muted;
- autoplay is blocked;
- the audio context is suspended;
- an audio asset is missing;
- decoding fails;
- a bus fails;
- reduced-audio preferences are active.

### Transition ownership

When screens change, music, ambient sound, and emitters must have explicit ownership transfer or disposal rules.

### Central rule

> Audio should clarify state changes, but the experience must remain understandable and functional when audio is unavailable, delayed, interrupted, muted, or removed.

---

## 15. Phase 13 — Accessibility, Responsiveness, and Device Adaptation

### Purpose

Ensure that device adaptation changes presentation method without removing access to meaning, state, or essential actions.

### Inclusive architecture

```text
Semantic State
    ↓
Accessibility Model
    ├── names
    ├── descriptions
    ├── roles
    ├── states
    ├── focus
    └── announcements
    ↓
Normalized Input
    ├── keyboard
    ├── pointer
    ├── touch
    ├── controller
    └── assistive technology
    ↓
Semantic Commands
    ↓
State Machine
    ↓
Adaptive Presentation
    ├── responsive UI
    ├── Three.js scene
    ├── camera
    ├── audio
    ├── motion policy
    └── quality policy
    ↓
Equivalent Feedback and Fallbacks
```

### Device adaptation

```text
Device and User Signals
    ↓
Normalized Capability Profile
    ↓
Policy Resolution
    ├── layout mode
    ├── input mode
    ├── quality tier
    ├── motion policy
    ├── audio policy
    └── rendering fallback
    ↓
Adaptive UI and Scene Composition
```

### Semantic requirements

Provide:

- meaningful headings;
- accessible names and descriptions;
- visible focus;
- selected, disabled, loading, and error states;
- keyboard operation;
- logical focus restoration;
- modal focus containment;
- live status where necessary;
- non-color-only state communication;
- alternatives to purely visual 3D cues.

### Responsive requirements

Validate:

- wide desktop;
- standard desktop;
- tablet landscape;
- tablet portrait;
- mobile portrait;
- mobile landscape;
- small viewport height;
- increased text scale;
- high zoom;
- safe-area changes;
- orientation changes.

### Quality and motion policies

Adapt:

- scene complexity;
- texture quality;
- effect density;
- camera movement;
- animation frequency;
- audio complexity;
- loading priority;
- WebGL fallback.

Preserve:

- essential actions;
- semantic state;
- selection identity;
- focus visibility;
- error recovery;
- content meaning.

### Central rule

> Adapt the way the experience is presented, never the user's access to its meaning, state, or essential actions.

---

## 16. Phase 14 — Authoring Tools and Client Presentation Production

### Purpose

Define the production workflow for creating, inspecting, saving, reviewing, approving, and presenting interactive Three.js screens.

### Authoring workflow

```text
Create or Open Project
    ↓
Select Template
    ↓
Assign Content and Assets
    ↓
Configure Scene and UI
    ↓
Configure Camera, Motion, Audio, and Interaction
    ↓
Schema Validation
    ↓
Runtime Preview
    ↓
Device and Accessibility Preview
    ↓
Save Working Draft
    ↓
Create Review Snapshot
    ↓
Client Review and Annotation
    ↓
Revise
    ↓
Approval Snapshot
    ↓
Publish or Showcase
```

### Authoring responsibilities

The editor should support:

- project creation;
- project switching;
- save slots;
- snapshot creation;
- screen selection;
- content assignment;
- asset assignment;
- camera controls;
- scene composition;
- UI configuration;
- transition configuration;
- audio configuration;
- accessibility metadata;
- responsive preview;
- quality preview;
- review annotations;
- client presentation mode.

### Preview contexts

The same semantic contracts, state machines, asset resolution, and presentation systems should operate across explicit contexts:

- author preview;
- device preview;
- accessibility preview;
- reviewer preview;
- showcase mode.

Preview context must not create a second incompatible runtime.

### Authored, derived, and editor state

```text
Authored Intent
    ├── project configuration
    ├── screen configuration
    ├── content records
    ├── asset references
    ├── presentation settings
    └── accessibility metadata

Derived Runtime State
    ├── resolved assets
    ├── scene graph
    ├── camera state
    ├── layout computation
    ├── animation state
    ├── audio nodes
    └── device adaptation

Editor State
    ├── selection
    ├── active panel
    ├── dirty draft
    ├── preview override
    ├── debug mode
    └── timeline position
```

### Client review

Every review result must be traceable to:

- a project snapshot;
- a runtime build;
- an asset manifest;
- a viewport or device profile;
- a known release identity.

### Central rule

> Authors should explore quickly, but every client-facing result must be traceable to validated authored intent and reproducible from a known snapshot.

---

## 17. Phase 15 — Testing, QA, Visual Regression, and Release Confidence

### Purpose

Establish evidence that a presentation is behaviorally correct, accessible, visually intentional, performant, resilient, and releasable.

### Quality dimensions

Evaluate:

- functional correctness;
- semantic correctness;
- input behavior;
- visual presentation;
- responsive behavior;
- accessibility;
- performance;
- resilience;
- determinism;
- maintainability;
- delivery readiness.

### Test pyramid

```text
release validation
  ↓
end-to-end and review tests
  ↓
visual regression and device tests
  ↓
integration and lifecycle tests
  ↓
unit and contract tests
```

### Test categories

#### Unit and contract tests

Cover:

- schemas;
- migrations;
- reducers;
- selectors;
- command normalization;
- state machines;
- layout calculations;
- camera calculations;
- budget calculations;
- release metadata.

#### Integration tests

Cover:

- template and state machine;
- input and command layer;
- asset loader and fallback manager;
- camera director and transitions;
- audio and semantic events;
- focus manager and responsive layout;
- lifecycle and cleanup.

#### End-to-end tests

Cover:

- opening the home screen;
- navigating to character selection;
- selecting a character;
- opening details;
- confirming selection;
- navigating to map selection;
- recovering from failures;
- returning to the launcher.

### Visual regression

Control:

- viewport;
- device pixel ratio;
- fonts;
- theme;
- quality tier;
- random seed;
- camera pose;
- animation time;
- asset readiness;
- motion policy.

Capture semantic points such as:

- screen-ready;
- content-selected;
- details-visible;
- dialog-open;
- loading-state;
- error-state;
- fallback-visible;
- showcase-entry.

Differences must be classified as:

- intentional change;
- approved baseline update;
- environmental variance;
- tolerable rendering noise;
- unintentional regression;
- unknown.

### Performance validation

Measure:

- startup time;
- time to interactive;
- first meaningful presentation;
- frame-time distribution;
- long-frame count;
- asset load duration;
- input response latency;
- memory growth;
- GPU resource lifecycle;
- transition cost.

Test representative states:

- initial load;
- home idle;
- character-selection idle;
- character rotation;
- map preview;
- selection transition;
- modal open;
- maximum scene complexity;
- reduced-quality state;
- fallback state.

### Resilience validation

Test:

- slow or intermittent network;
- missing or corrupt assets;
- timeout;
- cache miss;
- WebGL failure;
- context loss;
- shader failure;
- audio failure;
- quality downgrade;
- reduced motion;
- repeated screen enter and exit.

### Release confidence record

Every release candidate should connect:

```text
source revision
    +
project snapshot
    +
runtime build
    +
asset manifest
    +
device profile
    +
preference profile
    +
test run
    +
visual baselines
    +
performance samples
    +
known risks
    ↓
release confidence record
```

### Release rule

No unexplained critical behavior failure, unresolved essential accessibility failure, unexplained major visual regression, unacceptable performance regression, or unrecoverable delivery risk may pass the release gate.

---

## 18. Phase 16 — Deployment, Hosting, Observability, Rollback, and Client Delivery

### Purpose

Move validated presentations from authored project state to dependable, identifiable, observable, reversible client delivery.

### Delivery pipeline

```text
Author Project
    ↓
Create Project Snapshot
    ↓
Resolve and Validate Assets
    ↓
Run Quality Gates
    ↓
Build Immutable Artifact
    ↓
Record Artifact Identity
    ↓
Deploy to Review or Staging
    ↓
Run Health and Synthetic Checks
    ↓
Approve Promotion
    ↓
Deploy to Client Target
    ↓
Observe and Support
    ↓
Rollback or Retire When Required
```

### Deployment targets

- local development;
- authoring preview;
- review deployment;
- staging;
- production or final client delivery;
- offline or packaged delivery.

### Configuration classes

#### Build-time

- build mode;
- runtime version;
- asset base path;
- feature flags;
- source-map policy.

#### Deployment-time

- domain;
- API origin;
- telemetry endpoint;
- environment name;
- access policy;
- cache policy.

#### Project-authored

- themes;
- screens;
- content;
- navigation;
- assets;
- camera;
- audio;
- accessibility.

#### Runtime-derived

- GPU buffers;
- decoded textures;
- active mixers;
- loading state;
- temporary focus;
- in-memory caches.

### Build pipeline

```text
locked dependencies
  → source and contract validation
  → content validation
  → asset-manifest validation
  → unit and integration tests
  → accessibility and browser tests
  → visual regression
  → performance smoke tests
  → application build
  → artifact manifest
  → package
  → checksum or signing
```

### Artifact identity

An artifact must identify:

- release ID;
- source revision;
- project snapshot ID;
- asset manifest ID;
- runtime version;
- build metadata;
- environment;
- checksums.

Approved artifacts are immutable. A content or asset change creates a new artifact and release identity.

### Hosting

Separate:

- application runtime;
- static bundles;
- large assets;
- project data;
- telemetry;
- build infrastructure.

Use release-aware asset paths, versioned files, content hashes, or release-specific directories to avoid mutable untracked assets.

### Health checks

#### Infrastructure

- host reachable;
- TLS valid;
- DNS resolving;
- storage available;
- deployment process healthy.

#### Application

- entry route responds;
- runtime bundle loads;
- configuration parses;
- project snapshot loads;
- asset manifest resolves.

#### Presentation

- home screen initializes;
- required assets load;
- primary interaction works;
- fallback path works;
- release identity is reported.

### Observability

Track, where appropriate:

- release identity;
- project and screen;
- semantic state;
- asset ID;
- device capability profile;
- browser/runtime;
- quality tier;
- input mode;
- error category;
- startup success;
- asset failure rate;
- frame-time samples;
- context losses;
- navigation failures.

Telemetry must not block startup, interaction, offline delivery, or fallback behavior. Client telemetry must be minimal, documented, configurable, and privacy-conscious.

### Client delivery modes

- hosted presentation;
- embedded presentation;
- downloadable package;
- demonstration build;
- offline package.

### Client handoff package

Include:

- release identity;
- delivery mode;
- URL or package;
- access instructions;
- supported environments;
- primary journey;
- audio behavior;
- known issues;
- fallback instructions;
- ownership or support path;
- rollback or replacement process.

### Rollback

Rollback restores a known-good release identity, not an approximate previous state.

Retain:

- prior artifact;
- prior project snapshot;
- prior asset manifest;
- prior deployment metadata;
- prior environment configuration where required.

Rollback levels:

1. route rollback;
2. artifact rollback;
3. project snapshot rollback;
4. environment rollback.

After rollback:

```text
verify route
  → verify release identity
  → verify entry screen
  → verify primary interaction
  → verify required assets
  → record result
```

### Portability

Document:

- build command;
- runtime requirements;
- environment variables;
- asset storage layout;
- domain configuration;
- TLS requirements;
- cache policy;
- health checks;
- rollback procedure.

The project should not depend on undocumented dashboard actions or a single provider's hidden behavior.

### Central rule

> A production presentation is a versioned, validated, observable, supportable, and reversible artifact—not merely a running webpage.

---

## 19. End-to-End Architecture

### 19.1 Complete lifecycle

```text
Client Brief
    ↓
Use-Case Selection
    ↓
Screen Template Selection
    ↓
Project and Content Authoring
    ↓
Schema Validation
    ↓
Asset Processing and Manifest Registration
    ↓
Runtime Preview
    ↓
Semantic Interaction and Presentation Systems
    ↓
Persistence and Snapshot
    ↓
Accessibility, Visual, and Performance Validation
    ↓
Release Candidate
    ↓
Immutable Artifact
    ↓
Review Deployment
    ↓
Client Approval
    ↓
Production or Offline Delivery
    ↓
Observability and Support
    ↓
Rollback or Retirement
```

### 19.2 Runtime interaction lifecycle

```text
User input
    ↓
Input adapter
    ↓
Normalized semantic command
    ↓
Guard evaluation
    ↓
State transition
    ↓
Semantic event
    ├── UI projection
    ├── scene projection
    ├── camera intent
    ├── animation cue
    ├── audio cue
    ├── persistence decision
    └── diagnostics
```

### 19.3 Release identity chain

```text
Source Revision
    + Project Snapshot
    + Runtime Build
    + Asset Manifest
    + Environment Configuration
    + Validation Evidence
    ↓
Immutable Release Artifact
    ↓
Hosted or Packaged Client Presentation
```

### 19.4 Failure philosophy

```text
Detect
  → classify
  → preserve authored intent
  → preserve semantic access
  → show meaningful status
  → activate fallback or recovery
  → record evidence
```

---

## 20. Implementation Roadmap

### Milestone 1 — Runtime proof

Implement:

- Next.js application shell;
- R3F canvas;
- one configurable home scene;
- typed project contract;
- Zod validation;
- Zustand runtime state;
- basic semantic UI;
- basic keyboard and pointer input;
- one camera preset;
- one processed hero asset;
- basic save and reload.

### Milestone 2 — Reusable selection

Implement:

- character-selection template;
- selectable content records;
- focus and selected states;
- camera focus behavior;
- loading and fallback states;
- basic transition system;
- save slots;
- project switching.

### Milestone 3 — Asset and content expansion

Implement:

- map-selection template;
- asset manifest;
- priority loading;
- Draco/KTX2 pipeline;
- budgets;
- progressive enhancement;
- migration support;
- project snapshots.

### Milestone 4 — Presentation systems

Implement:

- animation director;
- transition choreography;
- effects policies;
- audio buses and semantic cues;
- responsive composition;
- reduced motion;
- device quality profiles.

### Milestone 5 — Authoring and review

Implement:

- editor shell;
- template browser;
- inspector surfaces;
- preview profiles;
- snapshot review;
- client annotations;
- showcase mode.

### Milestone 6 — Quality and delivery

Implement:

- contract and integration tests;
- browser journeys;
- visual baselines;
- performance instrumentation;
- accessibility gates;
- release confidence records;
- immutable artifacts;
- review deployment;
- client handoff package;
- rollback path.

---

## 21. Master Acceptance Checklist

### Product and experience

- [ ] Product scope is focused on interactive Three.js game-menu and presentation experiences.
- [ ] Home-screen use case is defined.
- [ ] Character-selection use case is defined.
- [ ] Map-selection use case is defined.
- [ ] Client presentation use case is defined.
- [ ] Primary user journeys are documented.

### Architecture

- [ ] Layer boundaries are documented.
- [ ] Downward-only imports are enforced.
- [ ] Barrel import surfaces are used.
- [ ] Authored, runtime, editor, and release state are separated.
- [ ] Zod validation boundaries are defined.
- [ ] Three.js and UI ownership is defined.

### Runtime

- [ ] Runtime lifecycle is defined.
- [ ] Screen registry is defined.
- [ ] State machines are defined.
- [ ] Commands are typed.
- [ ] Events are typed.
- [ ] Errors are classified.
- [ ] Resource ownership and disposal are defined.

### Schemas and persistence

- [ ] Project schema is defined.
- [ ] Screen schema is defined.
- [ ] Content schema is defined.
- [ ] Asset manifest schema is defined.
- [ ] Save slots are defined.
- [ ] Autosave policy is defined.
- [ ] Snapshot policy is defined.
- [ ] Migration policy is defined.
- [ ] Recovery policy is defined.

### Assets

- [ ] Processing pipeline is defined.
- [ ] gltf-transform is included.
- [ ] Draco/KTX2 strategy is defined.
- [ ] Budgets are defined.
- [ ] Asset manifest is defined.
- [ ] Priority loading is defined.
- [ ] Fallback loading is defined.
- [ ] Resource disposal is tested.

### Presentation

- [ ] UI/scene composition is defined.
- [ ] Input normalization is defined.
- [ ] Camera architecture is defined.
- [ ] Navigation architecture is defined.
- [ ] Animation architecture is defined.
- [ ] Transition lifecycle is defined.
- [ ] Effects policies are defined.
- [ ] Audio architecture is defined.
- [ ] Audiovisual synchronization is defined.

### Inclusion

- [ ] Semantic names and states are defined.
- [ ] Focus behavior is defined.
- [ ] Keyboard path is defined.
- [ ] Pointer and touch paths are defined.
- [ ] Controller path is defined or contractually prepared.
- [ ] Responsive modes are defined.
- [ ] Reduced motion is defined.
- [ ] Reduced audio is defined.
- [ ] WebGL fallback is defined.
- [ ] Non-visual and non-audio alternatives are defined.

### Authoring

- [ ] Editor workflow is defined.
- [ ] Preview contexts are defined.
- [ ] Review snapshots are defined.
- [ ] Client annotations are defined.
- [ ] Showcase mode is defined.
- [ ] Project switching is defined.
- [ ] Presentation reset behavior is defined.

### Quality

- [ ] Unit tests are defined.
- [ ] Integration tests are defined.
- [ ] Browser journeys are defined.
- [ ] Accessibility tests are defined.
- [ ] Visual regression is defined.
- [ ] Performance tests are defined.
- [ ] Memory lifecycle tests are defined.
- [ ] Resilience tests are defined.
- [ ] Release gates are defined.
- [ ] Confidence records are defined.

### Delivery

- [ ] Environments are defined.
- [ ] Build pipeline is defined.
- [ ] Artifact identity is defined.
- [ ] Immutable artifacts are required.
- [ ] Hosting model is defined.
- [ ] Health checks are defined.
- [ ] Observability is defined.
- [ ] Client delivery modes are defined.
- [ ] Handoff package is defined.
- [ ] Backup and restore are defined.
- [ ] Rollback is defined.
- [ ] Portability runbook is defined.

---

## 22. Open Decisions

The following items remain implementation decisions rather than unresolved architectural principles:

1. Which browser versions and device capability profiles are supported first?
2. What exact frame-time, memory, startup, and payload budgets apply to each template?
3. Which visual comparison method is used initially?
4. Where are visual baselines and release artifacts stored?
5. What is the first persistence adapter: local file, browser storage, database, or a combination?
6. What access-control method protects private client reviews?
7. Which hosting target is canonical for the first deployed proof of concept?
8. Are service workers enabled for all hosted presentations?
9. How are offline packages launched on client systems?
10. What telemetry is permitted in client-facing presentations?
11. How many prior releases remain immediately rollback-ready?
12. Which findings automatically block a release?
13. Which controller and assistive-technology paths are included in the first milestone?
14. Should the editor expose direct performance budgets while authoring?
15. Which client-specific extension namespace is allowed in the core schemas?
16. Which deployment actions require human approval?
17. How frequently are backup restoration drills performed?
18. Should release artifacts be cryptographically signed?
19. Which runtime diagnostics remain available in showcase mode?
20. How are browser- and GPU-specific visual differences recorded?

These decisions should be resolved through implementation spikes, target-device validation, client requirements, and release-risk analysis rather than by weakening the core architecture.

---

## Final Architectural Statement

The completed system is a governed production pipeline for interactive Three.js presentations:

```text
Reusable templates
    +
Validated authored content
    +
Typed runtime contracts
    +
Deterministic persistence
    +
Optimized asset delivery
    +
Semantic UI and 3D composition
    +
Controlled motion and audio
    +
Inclusive device adaptation
    +
Authoring and review workflows
    +
Quality and release evidence
    +
Observable reversible delivery
    ↓
Professional client-ready game-menu experiences
```

The central rule of the entire architecture is:

> Preserve meaning, state, reproducibility, and recovery while allowing the visual presentation to be expressive, configurable, and client-specific.
