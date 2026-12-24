/* Only run in the disposable Wine prefix created by backup-wine.py. */
#define UNICODE
#include <windows.h>
#include <stdio.h>

static BOOL CALLBACK filename(HWND child, LPARAM data) {
    WCHAR type[64];
    GetClassNameW(child, type, 64);
    if (IsWindowVisible(child) && IsWindowEnabled(child) && !wcscmp(type, L"Edit")) {
        *(HWND *)data = child;
        return FALSE;
    }
    return TRUE;
}

static int choose(const WCHAR *title) {
    for (int i = 0; i < 250; ++i) {
        Sleep(100);
        HWND dialog = FindWindowW(L"#32770", title), edit = NULL;
        if (!dialog || !IsWindowVisible(dialog)) continue;
        EnumChildWindows(dialog, filename, (LPARAM)&edit);
        if (!edit) continue;
        Sleep(350);
        if (!SendMessageW(edit, WM_SETTEXT, 0, (LPARAM)L"C:\\Breeze.zip")) return 1;
        printf("Submitting %ls\n", title);
        fflush(stdout);
        PostMessageW(dialog, WM_COMMAND, IDOK, (LPARAM)GetDlgItem(dialog, IDOK));
        return 0;
    }
    fprintf(stderr, "Missing dialog: %ls\n", title);
    return 1;
}

int main(void) {
    return choose(L"Export data") || choose(L"Import data");
}
