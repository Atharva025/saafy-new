use std::sync::atomic::{AtomicBool, Ordering};
use std::time::Duration;
use tauri::{
    menu::{Menu, MenuItem, PredefinedMenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Emitter, Manager, PhysicalPosition, State, WebviewUrl, WebviewWindow,
    WebviewWindowBuilder, WindowEvent,
};
use tauri_plugin_autostart::{MacosLauncher, ManagerExt};
use tauri_plugin_global_shortcut::{Code, Shortcut, ShortcutState};
use tauri_plugin_window_state::StateFlags;

/// The web app listens for this event and drives the player.
const MEDIA_EVENT: &str = "media-control";
/// Passed when Windows starts Saafy at sign-in: it waits in the tray.
const HIDDEN_ARG: &str = "--hidden";
const TRAY: &str = "main";
/// The mini player: a small window that shows while the main one is minimised or in the tray.
const WIDGET: &str = "widget";
/// Its size in logical pixels, including the space around the card for the shadow (src/widget/widget.css).
const WIDGET_SIZE: (f64, f64) = (424.0, 168.0);

struct Shell {
    close_to_tray: AtomicBool,
    /// Set once the window has been shown, or should stay hidden until asked for.
    settled: AtomicBool,
    /// There is a song, and the mini player is turned on in Settings.
    widget: AtomicBool,
    /// Its window has been asked for. Creating it takes a moment, and a second request must not make another.
    widget_made: AtomicBool,
}

/// Puts the mini player back in the bottom right corner if no screen holds its middle any more.
fn keep_on_screen(widget: &WebviewWindow) {
    let (Ok(at), Ok(size), Ok(monitors)) =
        (widget.outer_position(), widget.outer_size(), widget.available_monitors())
    else {
        return;
    };
    let (x, y) = (at.x + size.width as i32 / 2, at.y + size.height as i32 / 2);
    let visible = monitors.iter().any(|m| {
        let (p, s) = (m.position(), m.size());
        x >= p.x && x < p.x + s.width as i32 && y >= p.y && y < p.y + s.height as i32
    });
    if !visible {
        to_corner(widget);
    }
}

fn to_corner(widget: &WebviewWindow) {
    let (Ok(Some(monitor)), Ok(size)) = (widget.primary_monitor(), widget.outer_size()) else {
        return;
    };
    // The work area leaves out the taskbar.
    let area = monitor.work_area();
    let _ = widget.set_position(PhysicalPosition::new(
        area.position.x + area.size.width as i32 - size.width as i32,
        area.position.y + area.size.height as i32 - size.height as i32,
    ));
}

fn show_widget(app: &AppHandle) {
    if !app.state::<Shell>().widget.load(Ordering::Relaxed) {
        return;
    }
    if let Some(widget) = app.get_webview_window(WIDGET) {
        if widget.is_visible().unwrap_or(false) {
            return;
        }
        keep_on_screen(&widget);
        let _ = app.emit_to(WIDGET, "widget-shown", ());
        let _ = widget.show();
    }
}

#[tauri::command]
fn hide_widget(app: AppHandle) {
    if let Some(widget) = app.get_webview_window(WIDGET) {
        let _ = widget.hide();
    }
}

#[tauri::command]
fn open_main(app: AppHandle) {
    show_main_window(&app);
}

/// Called once by the mini player when it has loaded, with the place it was last dragged to.
#[tauri::command]
fn place_widget(app: AppHandle, at: Option<PhysicalPosition<i32>>) {
    if let Some(widget) = app.get_webview_window(WIDGET) {
        match at {
            Some(at) => {
                let _ = widget.set_position(at);
                keep_on_screen(&widget);
            }
            None => to_corner(&widget),
        }
    }
}

/// Async, because creating a window from a normal command can lock up on Windows.
#[tauri::command]
async fn set_widget(app: AppHandle, on: bool) -> Result<(), String> {
    app.state::<Shell>().widget.store(on, Ordering::Relaxed);
    if !on {
        hide_widget(app);
        return Ok(());
    }
    if app.state::<Shell>().widget_made.swap(true, Ordering::SeqCst) {
        return Ok(());
    }
    WebviewWindowBuilder::new(&app, WIDGET, WebviewUrl::App("widget.html".into()))
        .title("Saafy mini player")
        .inner_size(WIDGET_SIZE.0, WIDGET_SIZE.1)
        .resizable(false)
        .maximizable(false)
        .minimizable(false)
        .decorations(false)
        .transparent(true)
        .shadow(false)
        .always_on_top(true)
        .skip_taskbar(true)
        // clicks work, but it never takes the keyboard away from what you are doing
        .focusable(false)
        .focused(false)
        .visible(false)
        .build()
        .map(|_| ())
        .map_err(|e| {
            app.state::<Shell>().widget_made.store(false, Ordering::SeqCst);
            e.to_string()
        })
}

/// Shows the window the first time only, so a late call can't undo closing it to the tray.
fn show_first_time(app: &AppHandle) {
    if !app.state::<Shell>().settled.swap(true, Ordering::Relaxed) {
        show_main_window(app);
    }
}

/// The page has drawn itself, so the window can appear without a blank flash.
#[tauri::command]
fn ready(app: AppHandle) {
    show_first_time(&app);
}

#[tauri::command]
fn set_title(app: AppHandle, title: String) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.set_title(&title);
    }
    if let Some(tray) = app.tray_by_id(TRAY) {
        // Windows cuts tray tooltips off at 127 characters.
        let _ = tray.set_tooltip(Some(title.chars().take(120).collect::<String>()));
    }
}

#[tauri::command]
fn set_close_to_tray(shell: State<Shell>, on: bool) {
    shell.close_to_tray.store(on, Ordering::Relaxed);
}

#[tauri::command]
fn opens_at_startup(app: AppHandle) -> bool {
    app.autolaunch().is_enabled().unwrap_or(false)
}

#[tauri::command]
fn set_opens_at_startup(app: AppHandle, on: bool) -> Result<(), String> {
    let autolaunch = app.autolaunch();
    let done = if on { autolaunch.enable() } else { autolaunch.disable() };
    done.map_err(|e| e.to_string())
}

fn show_main_window(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.show();
        let _ = window.unminimize();
        let _ = window.set_focus();
    }
    hide_widget(app.clone());
}

fn media(app: &AppHandle, action: &str) {
    let _ = app.emit(MEDIA_EVENT, action);
}

pub fn run() {
    let media_keys = [
        Shortcut::new(None, Code::MediaPlayPause),
        Shortcut::new(None, Code::MediaTrackNext),
        Shortcut::new(None, Code::MediaTrackPrevious),
    ];

    let start_hidden = std::env::args().any(|arg| arg == HIDDEN_ARG);

    tauri::Builder::default()
        .manage(Shell {
            close_to_tray: AtomicBool::new(true),
            settled: AtomicBool::new(start_hidden),
            widget: AtomicBool::new(false),
            widget_made: AtomicBool::new(false),
        })
        .invoke_handler(tauri::generate_handler![
            ready,
            set_title,
            set_close_to_tray,
            opens_at_startup,
            set_opens_at_startup,
            set_widget,
            place_widget,
            hide_widget,
            open_main
        ])
        // A second launch brings the running window forward instead of opening another.
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            show_main_window(app);
        }))
        // Size and place are remembered; whether it was hidden in the tray is not.
        .plugin(
            tauri_plugin_window_state::Builder::default()
                .with_state_flags(StateFlags::SIZE | StateFlags::POSITION | StateFlags::MAXIMIZED)
                // the mini player has one size, and remembers its own place
                .with_denylist(&[WIDGET])
                .build(),
        )
        .plugin(tauri_plugin_autostart::init(
            MacosLauncher::LaunchAgent,
            Some(vec![HIDDEN_ARG]),
        ))
        .plugin(tauri_plugin_opener::init())
        // The web app checks for new versions and asks first (src/shell/usePwa.js).
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(|app, shortcut, event| {
                    if event.state() != ShortcutState::Pressed {
                        return;
                    }
                    match shortcut.key {
                        Code::MediaPlayPause => media(app, "toggle"),
                        Code::MediaTrackNext => media(app, "next"),
                        Code::MediaTrackPrevious => media(app, "previous"),
                        _ => {}
                    }
                })
                .build(),
        )
        .setup(move |app| {
            use tauri_plugin_global_shortcut::GlobalShortcutExt;
            // Another app may already own a media key; that must not stop Saafy from starting.
            for key in media_keys {
                let _ = app.global_shortcut().register(key);
            }

            let toggle = MenuItem::with_id(app, "toggle", "Play / Pause", true, None::<&str>)?;
            let next = MenuItem::with_id(app, "next", "Next", true, None::<&str>)?;
            let previous = MenuItem::with_id(app, "previous", "Previous", true, None::<&str>)?;
            let show = MenuItem::with_id(app, "show", "Open Saafy", true, None::<&str>)?;
            let mini = MenuItem::with_id(app, "mini", "Show mini player", true, None::<&str>)?;
            let quit = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
            let menu = Menu::with_items(
                app,
                &[
                    &show,
                    &mini,
                    &PredefinedMenuItem::separator(app)?,
                    &toggle,
                    &next,
                    &previous,
                    &PredefinedMenuItem::separator(app)?,
                    &quit,
                ],
            )?;

            TrayIconBuilder::with_id(TRAY)
                .icon(app.default_window_icon().unwrap().clone())
                .tooltip("Saafy")
                .menu(&menu)
                .show_menu_on_left_click(false)
                .on_menu_event(|app, event| match event.id().as_ref() {
                    "show" => show_main_window(app),
                    "mini" => show_widget(app),
                    "toggle" | "next" | "previous" => media(app, event.id().as_ref()),
                    "quit" => app.exit(0),
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        show_main_window(tray.app_handle());
                    }
                })
                .build(app)?;

            // If the page never gets as far as `ready`, show the window anyway.
            let handle = app.handle().clone();
            std::thread::spawn(move || {
                std::thread::sleep(Duration::from_secs(6));
                show_first_time(&handle);
            });
            Ok(())
        })
        // Closing the window keeps the music playing in the tray, unless that is turned off in Settings.
        .on_window_event(|window, event| {
            let app = window.app_handle();
            if window.label() == WIDGET {
                if let WindowEvent::CloseRequested { api, .. } = event {
                    api.prevent_close();
                    let _ = window.hide();
                }
                return;
            }
            match event {
                WindowEvent::CloseRequested { api, .. } => {
                    if window.state::<Shell>().close_to_tray.load(Ordering::Relaxed) {
                        api.prevent_close();
                        let _ = window.hide();
                        show_widget(app);
                    } else {
                        app.exit(0);
                    }
                }
                // Windows reports minimising and restoring as a change of size.
                WindowEvent::Resized(_) => {
                    if window.is_minimized().unwrap_or(false) {
                        show_widget(app);
                    } else if window.is_visible().unwrap_or(false) {
                        hide_widget(app.clone());
                    }
                }
                _ => {}
            }
        })
        .run(tauri::generate_context!())
        .expect("error while running Saafy");
}
