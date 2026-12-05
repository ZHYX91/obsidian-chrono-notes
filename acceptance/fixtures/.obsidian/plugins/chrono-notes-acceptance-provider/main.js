const { Plugin, Notice } = require("obsidian");

const PLUGIN_ID = "chrono-notes";
const LEGACY_SETTINGS_FIXTURE = "Chrono release inputs/Settings 0.10.2.json";

module.exports = class ChronoAcceptanceProvider extends Plugin {
  onload() {
    for (const [stage, name] of [
      ["no-settings", "Prepare candidate without saved settings"],
      ["v21-settings", "Prepare saved settings from 0.10.2"],
    ]) {
      this.addCommand({
        id: `prepare-${stage}`,
        name,
        callback: async () => {
          try {
            await this.prepareSavedSettings(stage);
            new Notice("Prepared the synthetic settings input. Continue with the Chrono Notes UI.");
          } catch (error) {
            new Notice(`Chrono Notes settings fixture preparation failed: ${String(error)}`);
          }
        },
      });
    }
    this.addCommand({
      id: "prepare-second-calendar-pane",
      name: "Prepare a second calendar pane",
      callback: async () => {
        const workspace = this.app.workspace;
        const viewType = "chrono-notes-calendar";
        if (workspace.getLeavesOfType(viewType).length !== 1) {
          new Notice("Open exactly one Chrono Notes calendar before preparing the second pane.");
          return;
        }
        const leaf = workspace.getLeaf("split", "vertical");
        await leaf.setViewState({ type: viewType, active: true });
        await workspace.revealLeaf(leaf);
      },
    });
    // Explicit synthetic input preparation only; no product actions or verdicts.
    this.addCommand({
      id: "prepare-audit-task-link-dates",
      name: "Prepare audit task link dates",
      callback: async () => {
        const folder = "Audit task links";
        try {
          if (await this.app.vault.adapter.exists(folder)) {
            new Notice(`Audit fixture folder already exists: ${folder}. Use a fresh disposable Vault.`);
            return;
          }
          const fixtures = {
            "Audit task links.md": [
              "# Audit task link dates",
              "",
              "Keep this header and the tail sentinel unchanged.",
              "",
              "- [ ] Destination date [[📅 2026-11-02|会议笔记]] 📅 2026-11-05",
              "- [ ] Markdown label [📅 2026-11-05](<Audit task destination.md> \"📅 2026-11-02\")",
              "- [ ] Wiki alias [[📅 2026-11-02|📅 2026-11-05]]",
              "- [ ] Boundary marker 📅 [report](Audit task destination.md) 2026-11-05; deadline 📅 2026-11-07",
              "- [ ] Shared target only [[📅 2026-11-02]]",
              "",
              "Tail audit sentinel.",
              "",
            ].join("\n"),
            "📅 2026-11-02.md": [
              "This synthetic link destination must remain reachable after task rescheduling.",
              "",
            ].join("\n"),
            "Audit task destination.md": [
              "This synthetic note is the explicit Markdown link destination.",
              "",
            ].join("\n"),
          };
          await this.app.vault.createFolder(folder);
          for (const [name, content] of Object.entries(fixtures)) {
            await this.app.vault.create(`${folder}/${name}`, content);
          }
          new Notice(`Prepared synthetic audit inputs in ${folder}; inspect them through the product UI.`);
        } catch (error) {
          new Notice(`Audit fixture preparation failed: ${String(error)}`);
        }
      },
    });
    // Explicit lifecycle setup only. Creation and prompt decisions remain UI actions.
    this.addCommand({
      id: "prepare-lifecycle-reload",
      name: "Prepare lifecycle reload in 30 seconds",
      callback: () => {
        if (this.lifecycleReloadTimer) {
          new Notice("A lifecycle reload is already armed.");
          return;
        }
        const armedAt = new Date().toISOString();
        new Notice("Chrono Notes lifecycle reload armed for 30 seconds.");
        this.lifecycleReloadTimer = window.setTimeout(async () => {
          this.lifecycleReloadTimer = null;
          const observation = {
            armedAt,
            firedAt: new Date().toISOString(),
            dialogText: document.querySelector(".modal-content")?.textContent ?? null,
            activePathBefore: this.app.workspace.getActiveFile()?.path ?? null,
            loadedBefore: Boolean(this.app.plugins.getPlugin("chrono-notes")),
          };
          try {
            await this.app.plugins.disablePlugin("chrono-notes");
            observation.disabledAt = new Date().toISOString();
            observation.loadedAfterDisable = Boolean(this.app.plugins.getPlugin("chrono-notes"));
            await this.app.plugins.enablePlugin("chrono-notes");
            observation.enabledAt = new Date().toISOString();
            observation.loadedAfterEnable = Boolean(this.app.plugins.getPlugin("chrono-notes"));
            observation.activePathAfter = this.app.workspace.getActiveFile()?.path ?? null;
          } catch (error) {
            observation.error = String(error);
          }
          await this.app.vault.adapter.write(`Chrono lifecycle ${armedAt.replaceAll(":", "-")}.json`, JSON.stringify(observation, null, 2));
          new Notice("Chrono Notes lifecycle reload observation saved.");
        }, 30000);
      },
    });
    this.register(() => window.clearTimeout(this.lifecycleReloadTimer));
    this.addCommand({
      id: "prepare-opening-calendar",
      name: "Prepare opening calendar",
      callback: async () => {
        const plugin = this.app.plugins.getPlugin("chrono-notes");
        await plugin.activateCalendarView({ year: 2026, month: 8, day: 31 });
      },
    });
    // Explicit input preparation only. Tested note creation still uses product UI.
    for (const [stage, template, day] of [
      ["context", "Context", 17],
      ["slow", "Slow", 20],
      ["failure", "Failure", 23],
      ["missing", "Missing", 24],
      ["cascade", "Context", 25],
    ]) {
      this.addCommand({
        id: `prepare-templater-${stage}`,
        name: `Prepare Templater ${stage}`,
        callback: async () => {
          const plugin = this.app.plugins.getPlugin("chrono-notes");
          const templater = this.app.plugins.getPlugin("templater-obsidian");
          if (!plugin || !templater) {
            new Notice("Prepared Templater dependency is unavailable.");
            return;
          }
          Object.assign(templater.settings, {
            templates_folder: "Templates",
            trigger_on_file_creation_mode: "folder",
            folder_templates: ["Daily", "Calendar/Range Notes"].map((folder) => ({
              folder, template: "Templates/Templater Automatic.md",
            })),
          });
          this.app.saveLocalStorage("templater-local-settings", {
            ...this.app.loadLocalStorage("templater-local-settings"),
            trigger_on_file_creation: true,
          });
          plugin.settings.templateEngine = "templater";
          plugin.settings.periodicNotes.daily.templatePath = `Templates/Templater ${template}.md`;
          plugin.settings.rangeNotes.templatePath = `Templates/Templater ${template}.md`;
          plugin.settings.cascadeLargerNotes = stage === "cascade";
          await plugin.saveSettings();
          await plugin.activateCalendarView({ year: 2026, month: 10, day });
        },
      });
    }
    this.addCommand({
      id: "prepare-ics-source-list",
      name: "Prepare ICS source list",
      callback: async () => {
        const plugin = this.app.plugins.getPlugin("chrono-notes");
        if (!plugin?.settings?.ics || typeof plugin.saveSettings !== "function") {
          new Notice("Chrono Notes ICS fixture is unavailable.");
          return;
        }
        plugin.settings.ics = {
          enabled: false,
          sources: Array.from({ length: 35 }, (_, index) =>
            `Calendars/Sources/${String(index + 1).padStart(2, "0")}.ics`),
        };
        await plugin.saveSettings();
      },
    });
    this.addCommand({
      id: "prepare-january-2029-calendar",
      name: "Prepare January 2029 calendar",
      callback: async () => {
        const plugin = this.app.plugins.getPlugin("chrono-notes");
        if (typeof plugin?.activateCalendarView !== "function") {
          new Notice("Chrono Notes calendar fixture is unavailable.");
          return;
        }
        await plugin.activateCalendarView({ year: 2029, month: 1, day: 3 });
      },
    });
  }

  async prepareSavedSettings(stage) {
    const { vault, plugins } = this.app;
    const { adapter } = vault;
    const marker = JSON.parse(await adapter.read(".obsidian-acceptance/marker.json"));
    const version = plugins.getPlugin(PLUGIN_ID)?.manifest?.version;
    if (marker.kind !== "obsidian-plugin-acceptance-vault" || marker.pluginId !== PLUGIN_ID ||
        !version || marker.candidate?.version !== version || vault.configDir !== ".obsidian") {
      throw new Error("Fixture setup requires the marker-bound Chrono Notes acceptance Vault.");
    }

    const pluginDirectory = `${vault.configDir}/plugins/${PLUGIN_ID}`;
    const settingsPath = `${pluginDirectory}/data.json`;
    const backupPath = `${pluginDirectory}/acceptance-before-${stage}.json`;
    if (await adapter.exists(backupPath)) {
      throw new Error("This input was already prepared. Use a fresh disposable Vault to retry it.");
    }

    const legacySettings = stage === "v21-settings" ? await adapter.read(LEGACY_SETTINGS_FIXTURE) : null;
    if (legacySettings !== null && JSON.parse(legacySettings).schemaVersion !== 21) {
      throw new Error("The saved settings fixture must use the 0.10.2 schema.");
    }

    // The fixture supplies input only. The loaded candidate owns every migration and UI save.
    // A stage-specific backup keeps the original synthetic settings recoverable.
    await plugins.disablePlugin(PLUGIN_ID);
    if (await adapter.exists(settingsPath)) await adapter.rename(settingsPath, backupPath);
    if (legacySettings !== null) await adapter.write(settingsPath, legacySettings);
    await plugins.enablePlugin(PLUGIN_ID);
    if (plugins.getPlugin(PLUGIN_ID)?.manifest?.version !== version) {
      throw new Error("The registered candidate did not reopen after settings preparation.");
    }
  }
};
