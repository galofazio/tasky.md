export type TasksModuleDependencies = {
  getVaultPath: () => Promise<string>;
};

let dependencies: TasksModuleDependencies | null = null;

export function configureTasksModule(nextDependencies: TasksModuleDependencies): void {
  dependencies = nextDependencies;
}

export async function resolveTaskVaultPath(): Promise<string> {
  if (!dependencies) {
    throw new Error("Tasks module is not configured");
  }

  return dependencies.getVaultPath();
}
