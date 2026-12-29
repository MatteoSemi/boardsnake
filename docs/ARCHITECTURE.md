# Runtime

Vite bundles strict TypeScript and Lucide. The DOM controller in main.ts schedules discrete Game ticks. Indices run left to right from the top. Rectangular subgrids allow irregular physical IDs while keeping wrapping unambiguous. Maze accepts only obstacles preserving grid connectivity. Twin snakes run parallel and move simultaneously. Peaceful wraps and permits overlapping segments. Portal moves once per tick with unchanged direction.

render.ts creates a semantic frame for SVG simulation and BLE. The wall receives remapped positions and a protocol-specific palette. Queue serializes one full transmission and retains at most one replacement. Normal disconnect drains active work before clearing. Unexpected loss stops subsequent chunks. Write duration bounds speed but cannot measure controller repaint time. Simulation runs without requesting a device. No telemetry or backend.
