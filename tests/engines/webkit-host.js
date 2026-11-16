// Minimal WebKitGTK automation host, run by GJS (`gjs -m webkit-host.js W H`).
//
// WebKitWebDriver needs a browser binary that opts in to automation. Epiphany
// 51's `--automation-mode` cannot navigate (its navigation policy waits on an
// ad-block filter manager that automation mode never initialises), and Fedora
// ships no MiniBrowser, so this is the smallest possible stand-in: one
// undecorated GTK window holding one WebKitWebView with default settings. The
// engine under test is the system WebKitGTK; there is no browser chrome, so the
// window size is the viewport size. Automation views use WebKit's ephemeral
// automation network session: nothing is read from or written to a profile.
import GLib from 'gi://GLib';
import Gtk from 'gi://Gtk?version=4.0';
import WebKit from 'gi://WebKit?version=6.0';

const width = Number(ARGV[0]) || 1280;
const height = Number(ARGV[1]) || 800;

Gtk.init();
// Pin the appearance so `prefers-color-scheme` is light whatever the desktop theme is.
const settings = Gtk.Settings.get_default();
settings.gtk_application_prefer_dark_theme = false;
try { settings.gtk_interface_color_scheme = Gtk.InterfaceColorScheme.LIGHT; } catch { /* GTK < 4.20 */ }
const loop = new GLib.MainLoop(null, false);
const context = new WebKit.WebContext();
context.set_automation_allowed(true);
const windows = new Set();

function createView() {
  const view = new WebKit.WebView({ web_context: context, is_controlled_by_automation: true });
  const window = new Gtk.Window({ default_width: width, default_height: height, decorated: false, title: 'liquid-glass WebKitGTK host' });
  window.set_child(view);
  windows.add(window);
  window.connect('close-request', () => { windows.delete(window); return false; });
  view.connect('close', () => window.destroy());
  window.present();
  return view;
}

context.connect('automation-started', (_context, session) => {
  const info = new WebKit.ApplicationInfo();
  info.set_name('WebKitGTK');
  info.set_version(WebKit.get_major_version(), WebKit.get_minor_version(), WebKit.get_micro_version());
  session.set_application_info(info);
  session.connect('create-web-view', () => createView());
});

loop.run();
