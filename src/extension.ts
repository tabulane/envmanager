import * as vscode from "vscode";
import { convertEnv, formatIssues, maskEnv, parseEnv, type ExportFormat } from "./env";
import { LicenseManager } from "./license";

export function activate(context: vscode.ExtensionContext): void {
  const license = new LicenseManager(
    {
      get: (key) => context.secrets.get(key),
      store: (key, value) => context.secrets.store(key, value),
      delete: (key) => context.secrets.delete(key),
    },
    () => vscode.workspace.getConfiguration("envmanager").get<string>("gumroadProductId", ""),
    fetch,
    () => vscode.workspace.getConfiguration("envmanager").get<string>("allAccessProductId", "")
  );

  const diagnostics = vscode.languages.createDiagnosticCollection("envmanager");
  context.subscriptions.push(diagnostics);

  const statusBar = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 100);
  statusBar.command = "envmanager.showLicenseStatus";
  context.subscriptions.push(statusBar);

  const refreshStatusBar = async (): Promise<void> => {
    statusBar.text = (await license.isPro()) ? "$(key) EnvManager Pro" : "$(key) EnvManager Free";
    statusBar.tooltip = "EnvManager license status";
    statusBar.show();
  };
  void refreshStatusBar();
  void license.recheckStored().then(refreshStatusBar, refreshStatusBar);

  const promptUpgrade = async (reason: string): Promise<void> => {
    const purchase = await vscode.window.showWarningMessage(reason, "Buy Pro", "Enter License Key");
    if (purchase === "Buy Pro") {
      await vscode.commands.executeCommand("envmanager.openPurchasePage");
    } else if (purchase === "Enter License Key") {
      await vscode.commands.executeCommand("envmanager.activateLicense");
    }
  };

  const requirePro = async (feature: string): Promise<boolean> => {
    if (await license.isPro()) return true;
    await promptUpgrade(`${feature} is a Pro feature.`);
    return false;
  };

  const sourceText = (editor: vscode.TextEditor): string =>
    editor.selection && !editor.selection.isEmpty
      ? editor.document.getText(editor.selection)
      : editor.document.getText();

  const openPreview = async (content: string, language: string, title: string): Promise<void> => {
    const doc = await vscode.workspace.openTextDocument({ content, language });
    await vscode.window.showTextDocument(doc, { preview: true });
    void title;
  };

  context.subscriptions.push(
    vscode.commands.registerCommand("envmanager.showMasked", async () => {
      const editor = vscode.window.activeTextEditor;
      if (!editor) {
        void vscode.window.showErrorMessage("Open a .env file first.");
        return;
      }
      const parsed = parseEnv(sourceText(editor));
      await openPreview(maskEnv(parsed), "plaintext", "Masked .env");
      if (parsed.issues.length > 0) {
        void vscode.window.showWarningMessage(
          `${parsed.issues.length} issue(s) found. Run "EnvManager: Validate .env File" for details.`
        );
      }
    }),
    vscode.commands.registerCommand("envmanager.validateEnv", async () => {
      const editor = vscode.window.activeTextEditor;
      if (!editor) {
        void vscode.window.showErrorMessage("Open a .env file first.");
        return;
      }
      const parsed = parseEnv(editor.document.getText());
      const diags = parsed.issues.map((issue) => {
        const lineIdx = issue.line - 1;
        const lineText = editor.document.lineAt(lineIdx).text;
        const range = new vscode.Range(lineIdx, 0, lineIdx, lineText.length);
        const severity =
          issue.severity === "error" ? vscode.DiagnosticSeverity.Error : vscode.DiagnosticSeverity.Warning;
        const d = new vscode.Diagnostic(range, issue.message, severity);
        d.source = "EnvManager";
        return d;
      });
      diagnostics.set(editor.document.uri, diags);
      await openPreview(formatIssues(parsed.issues), "plaintext", "EnvManager validation");
      void vscode.window.showInformationMessage(
        parsed.issues.length === 0
          ? "No issues found in this .env file."
          : `${parsed.issues.length} issue(s) found (see Problems panel).`
      );
    }),
    vscode.commands.registerCommand("envmanager.exportConverted", async () => {
      if (!(await requirePro("Export"))) return;
      const editor = vscode.window.activeTextEditor;
      if (!editor) {
        void vscode.window.showErrorMessage("Open a .env file first.");
        return;
      }
      const parsed = parseEnv(sourceText(editor));
      const picked = await vscode.window.showQuickPick(
        [
          { label: "JSON", value: "json" as ExportFormat, description: ".json object" },
          { label: "YAML", value: "yaml" as ExportFormat, description: ".yaml object" },
          { label: ".env.example", value: "example" as ExportFormat, description: "Keys with empty values" },
        ],
        { placeHolder: "Export as..." }
      );
      if (!picked) return;
      const ext = picked.value === "example" ? "env.example" : picked.value;
      const content = convertEnv(parsed, picked.value);
      const baseName =
        editor.document.fileName.split(/[\\/]/).pop()?.replace(/^\./, "") ?? "env";
      const defaultName = picked.value === "example" ? ".env.example" : `${baseName}.${ext}`;
      const uri = await vscode.window.showSaveDialog({
        defaultUri: vscode.Uri.joinPath(
          vscode.workspace.workspaceFolders?.[0]?.uri ?? vscode.Uri.file("/"),
          defaultName
        ),
      });
      if (!uri) return;
      await vscode.workspace.fs.writeFile(uri, new TextEncoder().encode(content));
      void vscode.window.showInformationMessage(`Saved ${uri.fsPath}`);
    }),
    vscode.commands.registerCommand("envmanager.openPurchasePage", async () => {
      const url = vscode.workspace.getConfiguration("envmanager").get<string>("purchaseUrl", "").trim();
      if (!url) {
        void vscode.window.showWarningMessage(
          "The purchase URL is not configured yet. Set envmanager.purchaseUrl (see LAUNCH_CHECKLIST.md)."
        );
        return;
      }
      await vscode.env.openExternal(vscode.Uri.parse(url));
    }),
    vscode.commands.registerCommand("envmanager.activateLicense", async () => {
      const key = await vscode.window.showInputBox({
        title: "EnvManager Pro",
        prompt: "Paste the license key from your Gumroad receipt",
        password: true,
        ignoreFocusOut: true,
        validateInput: (value) => (value.trim() ? undefined : "License key is required."),
      });
      if (!key) return;
      const outcome = await vscode.window.withProgress(
        { location: vscode.ProgressLocation.Notification, title: "Verifying license on Gumroad...", cancellable: false },
        () => license.verify(key, true)
      );
      if (outcome.ok) {
        void vscode.window.showInformationMessage("EnvManager Pro is activated. Thank you!");
      } else {
        void vscode.window.showErrorMessage(`Activation failed: ${outcome.reason}`);
      }
      await refreshStatusBar();
    }),
    vscode.commands.registerCommand("envmanager.deactivateLicense", async () => {
      await license.deactivate();
      await refreshStatusBar();
      void vscode.window.showInformationMessage("License key removed from this installation.");
    }),
    vscode.commands.registerCommand("envmanager.showLicenseStatus", async () => {
      if (await license.isPro()) {
        const state = await license.getState();
        void vscode.window.showInformationMessage(
          `EnvManager Pro is active.${state ? ` Verified at ${state.verifiedAt}.` : ""}`
        );
      } else {
        await promptUpgrade("EnvManager is running in Free mode.");
      }
    })
  );
}

export function deactivate(): void {
  // Nothing to dispose manually; SecretStorage persists the license.
}
