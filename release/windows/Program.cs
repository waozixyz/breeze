using System;
using System.IO;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace InnerBreeze;

internal static class Program
{
    [STAThread]
    static void Main()
    {
        ApplicationConfiguration.Initialize();
        using var window = new Form { Text = "Inner Breeze", Width = 1060, Height = 820,
            Icon = System.Drawing.Icon.ExtractAssociatedIcon(Application.ExecutablePath) };
        using var view = new WebView2 { Dock = DockStyle.Fill };
        window.Controls.Add(view);
        window.Shown += async (_, _) => {
            try {
                var data = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Inner Breeze", "WebView2");
                var environment = await CoreWebView2Environment.CreateAsync(null, data);
                await view.EnsureCoreWebView2Async(environment);
                view.CoreWebView2.SetVirtualHostNameToFolderMapping("app.innerbreeze.org",
                    Path.Combine(AppContext.BaseDirectory, "web"), CoreWebView2HostResourceAccessKind.Deny);
                view.Source = new Uri("https://app.innerbreeze.org/build/web/index.html#/start");
            } catch (Exception error) {
                MessageBox.Show(window, error.Message, "Inner Breeze", MessageBoxButtons.OK, MessageBoxIcon.Error);
                window.Close();
            }
        };
        Application.Run(window);
    }
}
