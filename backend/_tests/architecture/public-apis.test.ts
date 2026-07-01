import { describe, expectTypeOf, it } from "vitest";
import type { ColorMode, Settings, TagSetting } from "../../src/modules/settings/index.js";
import type { Task, TaskInput, TaskStatus } from "../../src/modules/tasks/index.js";

describe("module public APIs", () => {
  it("exposes the supported backend types", () => {
    const givenSample = givenBarrelSampleValues();

    const whenSamplesAreAssigned = whenAssigningBarrelSamples(givenSample);

    thenBarrelSamplesMatchTypes(whenSamplesAreAssigned);
  });
});

function givenBarrelSampleValues(): {
  colorMode: ColorMode;
  settings: Settings;
  tag: TagSetting;
  task: Task;
  input: TaskInput;
  status: TaskStatus;
} {
  return {
    colorMode: "light",
    settings: {
      vaultPath: "vault",
      colorMode: "light",
      accentColor: "#8844CC",
      assistant: { provider: "lmstudio", model: "qwen3-coder-30b", apiKey: "lm-studio" },
      tags: []
    },
    tag: { title: "work", hex: "#B8D8BA" },
    task: { id: "task_1", date: "2026-03-09", title: "Write tests", status: "pending" },
    input: { date: "2026-03-09", title: "Write tests" },
    status: "pending"
  };
}

function whenAssigningBarrelSamples(samples: ReturnType<typeof givenBarrelSampleValues>) {
  return samples;
}

function thenBarrelSamplesMatchTypes(samples: ReturnType<typeof givenBarrelSampleValues>): void {
  expectTypeOf(samples.colorMode).toMatchTypeOf<ColorMode>();
  expectTypeOf(samples.settings).toMatchTypeOf<Settings>();
  expectTypeOf(samples.tag).toMatchTypeOf<TagSetting>();
  expectTypeOf(samples.task).toMatchTypeOf<Task>();
  expectTypeOf(samples.input).toMatchTypeOf<TaskInput>();
  expectTypeOf(samples.status).toMatchTypeOf<TaskStatus>();
}
