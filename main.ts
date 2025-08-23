import { App, Notice, Plugin, PluginSettingTab, Setting, TFile } from 'obsidian';
import { PermaAPI } from "@harvard-lil/perma-js-sdk";

// const PLUGIN_NAME = 'Archive with Perma.cc';
const DEBUG = false; // Set to true to enable debug logging

function debugLog(message: string) {
	if (DEBUG) {
		console.log(message);
	}
}

interface PermaPluginSettings {
	permaAPIKey: string;
}

const DEFAULT_SETTINGS: Partial<PermaPluginSettings> = {
}

export default class PermaPlugin extends Plugin {
	settings: PermaPluginSettings;
	permaAPI: any = null;

	async onload() {
		await this.loadSettings();

		this.addCommand({
			id: 'add-permalink',
			name: 'Add permalink to this article',
			callback: () => this.addPermalink()
		})
		this.addRibbonIcon('infinity', 'Add Perma link', () => {
			this.addPermalink();
		});

		// This adds a settings tab so the user can configure various aspects of the plugin
		this.addSettingTab(new PermaSettingTab(this.app, this));
	}

	onunload() {

	}

	async loadSettings() {
		this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
	}

	async saveSettings() {
		await this.saveData(this.settings);
	}

	initPermaAPI() {
		// Init Perma API client (if API key is set)
		if (this.settings.permaAPIKey && this.settings.permaAPIKey !== '') {
			debugLog("Initializing Perma.cc API client.")
			this.permaAPI = new PermaAPI(this.settings.permaAPIKey)
		} else {
			debugLog("No Perma.cc API key set; skipping initialization.")
		}
	}

	addPermalinkProperty(file: TFile, permaLink: string) {
		this.app.fileManager.processFrontMatter(file, (frontmatter) => {
			frontmatter.permalink = permaLink;
			debugLog("Added permalink to frontmatter.");
			debugLog(`Frontmatter: ${frontmatter}`);
		});
	}

	addPermalink() {
		debugLog("Adding Perma.cc link for current note.")

		// Initialize Perma API if needed
		if (!this.permaAPI) {
			this.initPermaAPI();
			if (!this.permaAPI) {
				new Notice("Perma.cc API could not initialize. Please set your API key in the plugin settings.");
				return;
			}
		}

		// Get the current note file
		const file = this.app.workspace.getActiveFile();
		if (file instanceof TFile) {
			let sourceUrl: string | null = null;

			// https://docs.obsidian.md/Reference/TypeScript+API/FileManager/processFrontMatter
			debugLog("Before processFrontMatter()");
			this.app.fileManager.processFrontMatter(file, (frontmatter) => {
				debugLog(`Frontmatter: ${frontmatter}`);

				if (frontmatter && 'url' in frontmatter) {
					sourceUrl = frontmatter.url;
					debugLog(`Found source URL in frontmatter: ${sourceUrl}`);
				}

				if (sourceUrl && sourceUrl !== '') {
					debugLog(`**Source URL: ${sourceUrl}**`);
				}

				// const archive = { guid: "TEST1234" }; // Mock result for testing
				debugLog("Before createArchive() call.");
				this.permaAPI.createArchive(sourceUrl).then(async (archive: any) => {

					// 	// Notify that archive was created.
					debugLog("Perma.cc archive created: " + JSON.stringify(archive));
					new Notice(`Perma.cc link created: ${archive.guid}`);

					const permaLink = `https://perma.cc/${archive.guid}`;
					this.addPermalinkProperty(file, permaLink);
				}).catch((error: Error) => {
					console.error("Error creating Perma.cc archive: " + error);
					new Notice("Error creating Perma.cc archive.");
				});
				debugLog("After createArchive() call.");

			});
			debugLog("After processFrontMatter()");
		}
	}

}

class PermaSettingTab extends PluginSettingTab {
	plugin: PermaPlugin;

	constructor(app: App, plugin: PermaPlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	display(): void {
		const { containerEl } = this;

		containerEl.empty();

		new Setting(containerEl)
			.setName('Perma.cc API key')
			.setDesc('Your API key for the Perma.cc archiving service')
			.addText(text => {
				text.setValue(this.plugin.settings.permaAPIKey || '')
					.setPlaceholder('Enter API key')
					.onChange(async (value) => {
						this.plugin.settings.permaAPIKey = value.trim();
						await this.plugin.saveSettings();
					});
				text.inputEl.type = 'password';
			});
	}
}
