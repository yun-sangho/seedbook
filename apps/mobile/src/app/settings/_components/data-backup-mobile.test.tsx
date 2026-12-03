import { useOpenedBackupFileStore } from "@mobile/features/settings/stores/opened-backup-file-store";
import {
  __resetAccountForTests,
  accountStorage,
  activateAccount,
} from "@mobile/lib/account-storage";
import { STORAGE_MODE_KEY } from "@mobile/lib/storage-mode";
import { m } from "@seedbook/domain/copy";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DataBackupMobile } from "./data-backup-mobile";

const native = vi.hoisted(() => ({ readOpenedFile: vi.fn() }));
vi.mock("@mobile/lib/native/backup-file-io", () => ({
  readOpenedFile: native.readOpenedFile,
  saveBackupFile: vi.fn(),
}));

let pickerOpened = 0;

beforeEach(async () => {
  localStorage.clear();
  __resetAccountForTests();
  await activateAccount("u-1");
  pickerOpened = 0;
  native.readOpenedFile.mockReset();
  vi.spyOn(HTMLInputElement.prototype, "click").mockImplementation(() => {
    pickerOpened += 1;
  });
});
afterEach(() => {
  vi.restoreAllMocks();
});

function setMode(mode: "local" | "cloud") {
  accountStorage.setItem(STORAGE_MODE_KEY, mode);
}

async function renderScreen() {
  await act(async () => {
    render(<DataBackupMobile />);
  });
}

const importRow = () =>
  screen.getByRole("button", { name: new RegExp(m.settings_backup_import_title()) });

describe("DataBackupMobile import row", () => {
  it("is disabled while the data is saved in the cloud and says why", async () => {
    setMode("cloud");
    await renderScreen();

    expect((importRow() as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText(m.settings_backup_import_cloud_detail())).toBeTruthy();
  });

  it("does not open the file picker when pressed in cloud mode", async () => {
    setMode("cloud");
    await renderScreen();

    fireEvent.click(importRow());

    expect(pickerOpened).toBe(0);
  });

  it("opens the file picker in local mode", async () => {
    setMode("local");
    await renderScreen();

    expect((importRow() as HTMLButtonElement).disabled).toBe(false);
    expect(screen.getByText(m.settings_backup_import_detail())).toBeTruthy();
    fireEvent.click(importRow());

    expect(pickerOpened).toBe(1);
  });

  it("does not read a backup file opened from another app in cloud mode", async () => {
    setMode("cloud");

    await act(async () => {
      useOpenedBackupFileStore.setState({ url: "file:///backup.seedbook" });
      render(<DataBackupMobile />);
    });

    expect(native.readOpenedFile).not.toHaveBeenCalled();
    expect(screen.getByText(m.settings_backup_import_cloud_blocked())).toBeTruthy();
  });
});
