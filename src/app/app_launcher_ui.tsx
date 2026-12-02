import { nativePtrCast } from "ziran:contracts";
import { AppLauncherNewSteps } from "app_launcher";
import { AppLauncherNewPinnedSlots } from "app_launcher";
import { AppLauncherNewMore } from "app_launcher";
import { AppLauncherNewPinned } from "app_launcher";
import { AppLauncherNewTyped } from "app_launcher";
import { AppLauncherNewMoreCatalog } from "app_launcher";
import { AppLauncherNewTitles } from "app_launcher";
import { AppLauncherNewItems } from "app_launcher";
import { AppLauncherNewSubtitle } from "app_launcher";
import { AppLauncherNewIdentity } from "app_launcher";
import { ActionModal } from "kryon/tsx/action_modal";
// Authored UI composition; native application state remains in app_launcher.zi.
import * as NativeLayout from "kryon/layout";
import * as NativeModal from "kryon/modal";
import * as NativeSharedLauncher from "apps/launcher";
import { AppLauncherScreen } from "apps/tsx/launcher";
import * as NativeEditIcon from "mingcute/mingcute_regular_edit";
import * as State_app_launcher from "app_launcher";
import * as State_app_launcher_pins from "app_launcher_pins";
import {
    LauncherLibraryMove,
    LauncherLibraryName,
    LauncherLibrarySort,
    LauncherHeaderButtonWidth,
    LauncherHeadingWidth,
    LauncherScreenCards,
    LauncherWrappedIdentityHeight,
    app_launcher_update_drag
} from "app_launcher";
import {
    app_launcher_activate,
    app_launcher_close,
    app_launcher_install,
    app_launcher_is_favorite,
    app_launcher_open_pending,
    app_launcher_pins_changed
} from "app_launcher_state";
import { app_block_current_click } from "app_modal_state";
import {
    app_apply_nav_route,
    app_content_bottom_reserved,
    app_nav_desktop_rail_enabled,
    app_nav_profile_identity,
    app_nav_route_available,
    app_nav_route_label
} from "app_nav_state";
import { AppPropertiesHidden } from "app_properties";
import { save_settings } from "app_settings";
import { GuideOverlayProps, GuideOverlayStep, InnerBreeze } from "app_types";
import { app_nav_route_own_shape, app_nav_route_shape, bottom_nav_route_image } from "bottom_nav";
import { app_draw_favorites_dockView as app_draw_favorites_dock } from "bottom_nav_ui";
import { CssClass } from "css/Css";
import { ButtonEmphasis, ButtonTone, IconPlacement } from "kryon/control_props";
import { StyleTokenColor } from "kryon/drawing_props";
import { Rectangle, RectangleIntersection } from "kryon/geometry";
import { GridCellBounds, GridIndexAt, MeasureGrid } from "kryon/grid";
import { PointInBounds } from "kryon/input_protocol";
import { PaintRoundedFill, PaintRoundedOutline } from "kryon/paint_queue";
import { TextAlign } from "kryon/text_align";
import { Wrap } from "kryon/text_props";
import { End, TreePushScope, TreeRootBounds } from "kryon/tree";
import { PointerSample } from "kryon/tree_input";
import { Button } from "kryon/tsx/button";
import { DismissibleOverlay } from "kryon/tsx/overlay";
import { Text } from "kryon/tsx/text";
import {
    LauncherPlaceFavorite,
    LauncherRouteName,
    LauncherRoutes,
    LauncherToggleFavorite
} from "launcher_policy";
import { LocaleActiveCode, LocaleText } from "locale";
import { AppFontSize, AppScale, MetricsScale } from "metrics";
import { NativeContext } from "native_flags";
import {
    NodeAppCatalogIcon,
    NodeAppOfferCount,
    NodeAppOfferName,
    NodeAppOfferShown,
    NodeAppSlotFor,
    NodeAppTitle
} from "node_apps";
import { PackageAutomaticUnasked, PackageSetAutomatic } from "package_manager";
import { AppNavNodeSlot, AppNavRoute } from "route_types";
import {
    AppCopyText,
    AppTextFromCString,
    FrameTextHold,
    FrameTextSave,
    FrameTextRead
} from "text_buffers";
import { SampleTextFieldInput, TextInputWriteClipboard } from "text_input_host";
import { ScreenAppSelection } from "types";
import { GuideOverlayStepFor } from "widgets";
import { GuideOverlayView as GuideOverlay } from "widgets_ui";

export function app_draw_launcherView(app: NativeRef<InnerBreeze>, dock_drawn: boolean): void {
    app.launcher_panel_node = -1n;
    if (!app.launcher_open || app.host_feature !== 0n) {
        return;
    }
    if (app.modal.active !== 0n) {
        app_launcher_close(app);
        return;
    }
    app_launcher_open_pending(app);
    if (!app.launcher_open) {
        return;
    }
    let pointer = PointerSample(app.ui.session);
    if (app.launcher_drag_key !== 0n) {
        if (app.launcher_drag_route < 0n) {
            let found = false;
            for (let offer = s32(0n); offer < NodeAppOfferCount(); offer += s32(1)) {
                if (
                    NodeAppOfferName(offer) ===
                    AppTextFromCString(nativeRef(nativeAt(app.launcher_drag_name, 0n)), 25n)
                ) {
                    app.launcher_drag_route = -offer - 2n;
                    found = true;
                    break;
                }
            }
            if (!found) {
                app.launcher_drag_key = 0n;
                app.launcher_drag_moving = false;
            }
        }
        if (!pointer.down && !pointer.released) {
            app.launcher_drag_key = 0n;
            app.launcher_drag_moving = false;
        } else {
            app_launcher_update_drag(app, { x: pointer.x, y: pointer.y });
        }
    }
    let desktop = app_nav_desktop_rail_enabled(app) !== 0n;
    let panel: Rectangle = {
        x: 0.0,
        y: 0.0,
        width: float32(app.ui.view_width),
        height: float32(app.ui.view_height)
    };
    const result = <DismissibleOverlay
        session={app.ui.session}
        props={{
            key: NativeLayout.KeyHash("inbe/apps/overlay"),
            bounds: TreeRootBounds(app.ui.session),
            dismiss_disabled: app.breathing.screen === ScreenAppSelection
        }}
    />;
    if (result.closed) {
        app_launcher_close(app);
        return;
    }
    if (result.panel_node < 0n || !TreePushScope(app.ui.session, result.panel_node)) {
        return;
    }
    app.launcher_panel_node = result.panel_node;
    PaintRoundedFill(
        app.ui.session,
        result.panel_node,
        panel,
        0.0,
        4n,
        StyleTokenColor("launcher-canvas")
    );
    let margin = AppScale(20n);
    let x = s32(panel.x) + margin;
    let width = s32(panel.width) - margin * 2n;
    let title_y = AppScale(24n);
    let compact_header = width < AppScale(500n);
    let search_y: s32 = s32(0n);
    {
        let identity = AppLauncherNewIdentity();
        let subtitle = AppLauncherNewSubtitle();
        app_nav_profile_identity(
            app,
            nativeSlice(identity),
            identity.count,
            nativeSlice(subtitle),
            subtitle.count
        );
        let account_label = FrameTextSave(
            nativeRef(app.ui.frame_text),
            AppTextFromCString(nativeRef(nativeAt(identity, 0n)), s32(identity.count))
        );
        let account_icon = FrameTextSave(
            nativeRef(app.ui.frame_text),
            compact_header ? "" : app_nav_route_own_shape(s32(AppNavRoute.APP_NAV_ROUTE_PROFILE))
        );
        let edit_label = FrameTextSave(
            nativeRef(app.ui.frame_text),
            LocaleText(app.launcher_editing ? "done_button" : "launcher_edit_apps")
        );
        let title_label = FrameTextSave(nativeRef(app.ui.frame_text), LocaleText("launcher_title"));
        const account_text = FrameTextRead(nativeRef(app.ui.frame_text), account_label);
        const account_shape = FrameTextRead(nativeRef(app.ui.frame_text), account_icon);
        const account_id: s32 = 6792n;
        let profile_w = LauncherHeaderButtonWidth(
            account_id, account_text, account_shape, ButtonEmphasis.ButtonEmphasisGhost, false, false
        );
        if (profile_w < AppScale(44n)) {
            profile_w = AppScale(44n);
        }
        const edit_text = FrameTextRead(nativeRef(app.ui.frame_text), edit_label);
        let edit_w = LauncherHeaderButtonWidth(
            0n,
            edit_text,
            NativeEditIcon.Shape,
            ButtonEmphasis.ButtonEmphasisSoft,
            compact_header,
            app.launcher_editing
        );
        if (edit_w < AppScale(44n)) {
            edit_w = AppScale(44n);
        }
        let header_gap = AppScale(8n);
        const title = FrameTextRead(nativeRef(app.ui.frame_text), title_label);
        const title_class = CssClass("launcher-title");
        const title_w = LauncherHeadingWidth(app.ui.session, title, title_class);
        let controls_y = title_y;
        let profile_x = x + width - AppScale(52n) - edit_w - header_gap - profile_w;
        if (profile_x < x + title_w + header_gap) {
            controls_y = controls_y + AppScale(56n);
            profile_x = x;
        }
        let profile_max = width - edit_w - header_gap;
        let wrapped_account = profile_w > profile_max;
        let account_h = AppScale(44n);
        if (wrapped_account) {
            profile_w = profile_max;
            account_h = LauncherWrappedIdentityHeight(
                app.ui.session, account_text, profile_w - AppScale(24n)
            ) + AppScale(20n);
            if (account_h < AppScale(44n)) {
                account_h = AppScale(44n);
            }
        }
        <Text
            session={app.ui.session}
            props={{
                text: title,
                size: AppScale(28n),
                wrap: Wrap.TextWrapNone,
                class_name: title_class,
                bounds: {
                    x: float32(x),
                    y: float32(title_y),
                    width: float32(controls_y === title_y ? profile_x - x - header_gap : width - AppScale(52n)),
                    height: float32(AppScale(40n))
                }
            }}
        />;
        const account_bounds: Rectangle = {
            x: float32(profile_x),
            y: float32(controls_y),
            width: float32(profile_w),
            height: float32(account_h)
        };
        const account_clicked = <Button
            session={app.ui.session}
            props={{
                key: NativeLayout.KeyHash("inbe/apps/profile"),
                id: account_id,
                label: account_text,
                icon_shape: wrapped_account ? "" : account_shape,
                icon_only: wrapped_account,
                emphasis: ButtonEmphasis.ButtonEmphasisGhost,
                bounds: account_bounds
            }}
        />;
        if (account_clicked) {
            app_launcher_activate(app, s32(AppNavRoute.APP_NAV_ROUTE_PROFILE));
            End(app.ui.session);
            return;
        }
        if (wrapped_account) {
            <Text
                session={app.ui.session}
                props={{
                    text: account_text,
                    size: AppScale(16n),
                    wrap: Wrap.TextWrapAnywhere,
                    align: TextAlign.TextAlignCenter,
                    vertical_align: TextAlign.TextAlignCenter,
                    bounds: {
                        x: account_bounds.x + float32(AppScale(12n)),
                        y: account_bounds.y,
                        width: float32(profile_w - AppScale(24n)),
                        height: account_bounds.height
                    }
                }}
            />;
        }
        const edit_clicked = <Button
            session={app.ui.session}
            props={{
                key: NativeLayout.KeyHash("inbe/apps/edit"),
                label: edit_text,
                icon_shape: NativeEditIcon.Shape,
                icon_only: compact_header,
                selected: app.launcher_editing,
                emphasis: ButtonEmphasis.ButtonEmphasisSoft,
                bounds: {
                    x: float32(profile_x + profile_w + header_gap),
                    y: float32(controls_y),
                    width: float32(edit_w),
                    height: float32(AppScale(44n))
                }
            }}
        />;
        if (edit_clicked) {
            app.launcher_editing = !app.launcher_editing;
            app.launcher_drag_key = 0n;
            app.launcher_drag_moving = false;
            app_block_current_click(app);
        }
        search_y = controls_y + account_h + AppScale(12n);
    }
    let settings_clicked = false;
    {
        let settings_label = FrameTextSave(
            nativeRef(app.ui.frame_text),
            LocaleText("settings_title")
        );
        let settings_shape = FrameTextSave(
            nativeRef(app.ui.frame_text),
            app_nav_route_own_shape(s32(AppNavRoute.APP_NAV_ROUTE_SETTINGS))
        );
        settings_clicked = <Button
            session={app.ui.session}
            props={{
                key: NativeLayout.KeyHash("inbe/apps/settings"),
                label: FrameTextRead(nativeRef(app.ui.frame_text), settings_label),
                icon_shape: FrameTextRead(nativeRef(app.ui.frame_text), settings_shape),
                icon_only: true,
                emphasis: ButtonEmphasis.ButtonEmphasisGhost,
                bounds: {
                    x: float32(x + width - AppScale(44n)),
                    y: float32(title_y),
                    width: float32(AppScale(44n)),
                    height: float32(AppScale(44n))
                }
            }}
        />;
    }
    if (settings_clicked) {
        app_launcher_close(app);
        app_apply_nav_route(app, s32(AppNavRoute.APP_NAV_ROUTE_SETTINGS));
        End(app.ui.session);
        return;
    }
    State_app_launcher.launcher_screen.query = app.launcher_search;
    State_app_launcher.launcher_screen.cursor = app.launcher_search_cursor;
    State_app_launcher.launcher_screen.anchor = app.launcher_search_anchor;
    State_app_launcher.launcher_screen.scroll_x = app.launcher_search_scroll;
    State_app_launcher.launcher_screen.focused = app.launcher_search_focused;
    State_app_launcher.launcher_screen.grid = app.launcher_grid_view;
    State_app_launcher.launcher_screen.scroll = app.launcher_scroll;
    let items = AppLauncherNewItems();
    let titles = AppLauncherNewTitles();
    let routes = LauncherRoutes();
    let canonical: [string, string, string, string, string, string] = [
        "Diary",
        "Habits",
        "Lists",
        "Lumi",
        "Practice",
        "Leaderboard"
    ];
    let count: s32 = s32(0);
    for (let index = s32(0n); index < app.launcher_favorite_count; index += s32(1)) {
        if (
            !app.launcher_editing &&
            AppPropertiesHidden(LauncherRouteName(nativeAt(app.launcher_favorites, index)))
        ) {
            continue;
        }
        nativeSet(
            State_app_launcher.launcher_screen_routes,
            count,
            nativeAt(app.launcher_favorites, index)
        );
        count = count + 1n;
    }
    let more_catalog = AppLauncherNewMoreCatalog();
    let more_catalog_count: s32 = s32(0);
    for (const route of routes) {
        if (
            app_launcher_is_favorite(app, route) ||
            (AppNavNodeSlot(route) >= 0n && !app_nav_route_available(app, route))
        ) {
            continue;
        }
        if (!app.launcher_editing && AppPropertiesHidden(LauncherRouteName(route))) {
            continue;
        }
        nativeSet(more_catalog, more_catalog_count, route);
        more_catalog_count = more_catalog_count + 1n;
    }
    for (let offer = s32(0n); offer < NodeAppOfferCount(); offer += s32(1)) {
        let name = NodeAppOfferName(offer);
        if (
            NodeAppOfferShown(offer) &&
            NodeAppSlotFor(name) < 0n &&
            (app.launcher_editing || !AppPropertiesHidden(name))
        ) {
            nativeSet(more_catalog, more_catalog_count, -offer - 2n);
            more_catalog_count = more_catalog_count + 1n;
        }
    }
    LauncherLibrarySort(app, nativeSlice(more_catalog, 0n, more_catalog_count));
    for (let index = s32(0n); index < more_catalog_count; index += s32(1)) {
        nativeSet(State_app_launcher.launcher_screen_routes, count, nativeAt(more_catalog, index));
        count = count + 1n;
    }
    for (let index = s32(0n); index < count; index += s32(1)) {
        let route = nativeAt(State_app_launcher.launcher_screen_routes, index);
        let title =
            route >= 0n ? app_nav_route_label(route) : NodeAppTitle(LauncherLibraryName(route));
        AppCopyText(title, nativeSlice(nativeAt(titles, index)));
        let search = LauncherLibraryName(route);
        for (let at = s32(0n); at <= 5n; at += s32(1)) {
            if (nativeAt(routes, at) === route) {
                search = nativeAt(canonical, at);
            }
        }
        nativeSet(items, index, {
            title: AppTextFromCString(nativeRef(nativeAt(nativeAt(titles, index), 0n)), 256n),
            search: search,
            favorite: route >= 0n && app_launcher_is_favorite(app, route)
        });
    }
    let bottom_dock = app_content_bottom_reserved(app);
    let status = "";
    if (State_app_launcher_pins.launcher_pin_status >= 0n) {
        let status_key =
            State_app_launcher_pins.launcher_pin_status === 2n
                ? "launcher_pin_added"
                : "launcher_pin_requested";
        if (State_app_launcher_pins.launcher_pin_status === 0n) {
            status_key = "launcher_pin_failed";
        }
        status = LocaleText(status_key);
    }
    let typed = AppLauncherNewTyped();
    let input = SampleTextFieldInput(true, nativeSlice(typed));
    let layout = AppLauncherScreen(
        app.ui.session,
        nativeRef(State_app_launcher.launcher_screen),
        {
            bounds: {
                x: float32(x),
                y: float32(search_y),
                width: float32(width),
                height: float32(app.ui.view_height - bottom_dock - AppScale(12n) - search_y)
            },
            scale: MetricsScale(),
            locale: LocaleActiveCode(),
            input: input,
            search_class: CssClass("launcher-search"),
            heading_class: CssClass("launcher-heading"),
            muted_class: CssClass("launcher-muted"),
            empty_favorites: true,
            status: status,
            context: NativeContext(app),
            cards: LauncherScreenCards
        },
        nativeSlice(items, 0n, count)
    );
    app.launcher_search = State_app_launcher.launcher_screen.query;
    app.launcher_search_cursor = State_app_launcher.launcher_screen.cursor;
    app.launcher_search_anchor = State_app_launcher.launcher_screen.anchor;
    app.launcher_search_scroll = State_app_launcher.launcher_screen.scroll_x;
    app.launcher_search_focused = State_app_launcher.launcher_screen.focused;
    app.launcher_scroll = State_app_launcher.launcher_screen.scroll;
    if (layout.clipboard_write) {
        TextInputWriteClipboard(
            AppTextFromCString(nativeRef(nativeAt(layout.clipboard_text, 0n)), 128n)
        );
    }
    if (layout.changed) {
        app.launcher_grid_view = State_app_launcher.launcher_screen.grid;
        app.launcher_drag_key = 0n;
        app.launcher_drag_moving = false;
        save_settings(app);
        app_block_current_click(app);
    }
    let pinned_count = State_app_launcher.launcher_screen.favorites;
    let more_count = State_app_launcher.launcher_screen.count - pinned_count;
    let pinned = AppLauncherNewPinned();
    let more = AppLauncherNewMore();
    for (let index = s32(0n); index < pinned_count; index += s32(1)) {
        nativeSet(
            pinned,
            index,
            nativeAt(
                State_app_launcher.launcher_screen_routes,
                nativeAt(State_app_launcher.launcher_screen.visible, index)
            )
        );
    }
    for (let index = s32(0n); index < more_count; index += s32(1)) {
        nativeSet(
            more,
            index,
            nativeAt(
                State_app_launcher.launcher_screen_routes,
                nativeAt(State_app_launcher.launcher_screen.visible, pinned_count + index)
            )
        );
    }
    let scrolled = layout.scrolled;
    let pinned_bounds = layout.favorites_bounds;
    let more_bounds = layout.library_bounds;
    let tile_height = layout.tile_height;
    let gap = layout.gap;
    let pinned_cells = MeasureGrid({
        columns: layout.columns,
        gap: gap,
        bounds: {
            x: pinned_bounds.x,
            y: pinned_bounds.y + float32(AppScale(36n)),
            width: pinned_bounds.width,
            height: 0.0
        }
    });
    let more_cells = MeasureGrid({
        columns: layout.columns,
        gap: gap,
        bounds: {
            x: more_bounds.x,
            y: more_bounds.y + float32(AppScale(36n)),
            width: more_bounds.width,
            height: 0.0
        }
    });
    let pinned_slots = AppLauncherNewPinnedSlots();
    for (let index = s32(0n); index < pinned_count; index += s32(1)) {
        nativeSet(pinned_slots, index, GridCellBounds(pinned_cells, index, tile_height));
    }
    let query_empty =
        AppTextFromCString(nativeRef(nativeAt(app.launcher_search, 0n)), 128n).count === 0n;
    if (!dock_drawn) {
        app_draw_favorites_dock(app);
    }
    if (app.launcher_drag_key !== 0n && app.launcher_drag_moving) {
        let point = app.launcher_drag_pointer;
        let target = app.launcher_dock_drop_index;
        if (
            query_empty &&
            scrolled.opened &&
            PointInBounds(point.x, point.y, scrolled.viewport) &&
            PointInBounds(point.x, point.y, pinned_bounds)
        ) {
            target = GridIndexAt(
                pinned_cells,
                point.x,
                point.y,
                tile_height,
                app.launcher_favorite_count
            );
            let highlight = pinned_bounds;
            if (target < pinned_count) {
                highlight = nativeAt(pinned_slots, target);
            }
            highlight = RectangleIntersection(highlight, scrolled.viewport);
            PaintRoundedOutline(
                app.ui.session,
                -1n,
                highlight,
                float32(AppScale(12n)),
                12n,
                float32(AppScale(2n)),
                StyleTokenColor("accent")
            );
        }
        if (app.launcher_drag_released) {
            if (target >= 0n) {
                if (
                    app.launcher_drag_route >= 0n &&
                    app_launcher_install(app, app.launcher_drag_route)
                ) {
                    app.launcher_favorite_count = LauncherPlaceFavorite(
                        nativeSlice(app.launcher_favorites),
                        app.launcher_favorite_count,
                        app.launcher_drag_route,
                        target
                    );
                    app_launcher_pins_changed(app);
                }
            } else if (
                query_empty &&
                scrolled.opened &&
                PointInBounds(point.x, point.y, scrolled.viewport) &&
                PointInBounds(point.x, point.y, more_bounds)
            ) {
                if (
                    app.launcher_drag_route >= 0n &&
                    app_launcher_is_favorite(app, app.launcher_drag_route)
                ) {
                    app.launcher_favorite_count = LauncherToggleFavorite(
                        nativeSlice(app.launcher_favorites),
                        app.launcher_favorite_count,
                        app.launcher_drag_route
                    );
                    app_launcher_pins_changed(app);
                }
                target = GridIndexAt(more_cells, point.x, point.y, tile_height, more_count);
                LauncherLibraryMove(
                    app,
                    nativeSlice(more, 0n, more_count),
                    app.launcher_drag_route,
                    target
                );
            }
            app.launcher_drag_key = 0n;
            app.launcher_drag_moving = false;
            app_block_current_click(app);
        } else {
            if (scrolled.opened && PointInBounds(point.x, point.y, scrolled.viewport)) {
                let margin = float32(AppScale(32n));
                if (point.y < scrolled.viewport.y + margin) {
                    app.launcher_scroll = app.launcher_scroll - AppScale(8n);
                } else if (point.y > scrolled.viewport.y + scrolled.viewport.height - margin) {
                    app.launcher_scroll = app.launcher_scroll + AppScale(8n);
                }
                if (app.launcher_scroll < 0n) {
                    app.launcher_scroll = 0n;
                }
                if (app.launcher_scroll > scrolled.max_scroll) {
                    app.launcher_scroll = scrolled.max_scroll;
                }
            }
            const route = app.launcher_drag_route;
            const label = FrameTextHold(
                nativeRef(app.ui.frame_text),
                route >= 0n ? app_nav_route_label(route) : NodeAppTitle(LauncherLibraryName(route))
            );
            const icon_shape = route >= 0n
                ? app_nav_route_shape(route)
                : NodeAppCatalogIcon(LauncherLibraryName(route));
            let image = bottom_nav_route_image(route, label);
            if (route < 0n) {
                image.asset_path = "";
                image.alt_text = "";
                image.source = { x: 0.0, y: 0.0, width: 0.0, height: 0.0 };
            }
            let bounds = app.launcher_drag_bounds;
            bounds.x = point.x - app.launcher_drag_grab.x;
            bounds.y = point.y - app.launcher_drag_grab.y;
            PaintRoundedFill(
                app.ui.session,
                -1n,
                bounds,
                float32(AppScale(12n)),
                12n,
                StyleTokenColor("launcher-canvas")
            );
            <Button
                session={app.ui.session}
                props={{
                    id: 7290n,
                    label: label,
                    image: image,
                    icon_shape: icon_shape,
                    bounds: bounds,
                    icon_placement: app.launcher_drag_vertical
                        ? IconPlacement.IconPlacementAbove
                        : IconPlacement.IconPlacementLeading,
                    class_name: CssClass("launcher-tile"),
                    emphasis: ButtonEmphasis.ButtonEmphasisSoft,
                    selected: true,
                    disabled: true
                }}
            />;
        }
    } else if (app.launcher_drag_released) {
        app.launcher_drag_key = 0n;
    }
    End(app.ui.session);
    if (app.launcher_guide_seen === 0n) {
        let steps = AppLauncherNewSteps();
        nativeSet(steps, 0n, GuideOverlayStepFor(layout.search_bounds, "launcher_guide_find"));
        app.launcher_guide_step = 0n;
        const guide: GuideOverlayProps = {
            steps: nativePtrCast<GuideOverlayStep>(nativeRef(nativeAt(steps, 0n))),
            count: 1n,
            step: nativePtrCast<s32>(nativeRef(app.launcher_guide_step)),
            view_width: app.ui.view_width,
            view_height: app.ui.view_height,
            reserved_top: 0n,
            reserved_bottom: bottom_dock,
            max_width: AppScale(320n),
            line_gap: 0n,
            paragraph_font: AppFontSize(),
            previous_requested: app.ui.manual_previous,
            next_requested: app.ui.manual_next,
            close_requested: app.ui.manual_close
        };
        let result = GuideOverlay(guide);
        if (result.finished !== 0n || result.closed !== 0n) {
            app.launcher_guide_seen = 1n;
            save_settings(app);
            app_block_current_click(app);
        }
    } else {
        app_launcher_ask_package_updates(app);
    }
}

export function app_launcher_ask_package_updates(app: NativeRef<InnerBreeze>): void {
    if (State_app_launcher.launcher_package_updates_closed || !PackageAutomaticUnasked()) {
        return;
    }
    let decline_range = FrameTextSave(
        nativeRef(app.ui.frame_text),
        LocaleText("package_updates_decline")
    );
    let allow_range = FrameTextSave(
        nativeRef(app.ui.frame_text),
        LocaleText("package_updates_allow")
    );
    let title_range = FrameTextSave(
        nativeRef(app.ui.frame_text),
        LocaleText("package_updates_title")
    );
    let message_range = FrameTextSave(
        nativeRef(app.ui.frame_text),
        LocaleText("package_updates_message")
    );
    let actions: [NativeModal.ActionModalAction, NativeModal.ActionModalAction] = [
        {
            key: 0n,
            disabled: false,
            label: FrameTextRead(nativeRef(app.ui.frame_text), decline_range),
            tone: ButtonTone.ButtonToneNeutral,
            emphasis: ButtonEmphasis.ButtonEmphasisSoft
        },
        {
            key: 0n,
            disabled: false,
            label: FrameTextRead(nativeRef(app.ui.frame_text), allow_range),
            tone: ButtonTone.ButtonToneNeutral,
            emphasis: ButtonEmphasis.ButtonEmphasisSoft
        }
    ];
    const modal = <ActionModal
        session={app.ui.session}
        props={{
            key: NativeLayout.KeyHash("inbe/apps/package-updates"),
            title: FrameTextRead(nativeRef(app.ui.frame_text), title_range),
            message: FrameTextRead(nativeRef(app.ui.frame_text), message_range),
            max_width: 420n
        }}
        actions={nativeSlice(actions, 0n, 2n)}
    />;
    const answer = modal.action;
    if (answer === 0n) {
        return;
    }
    if (answer === 1n) {
        PackageSetAutomatic(false);
    } else if (answer === 2n) {
        PackageSetAutomatic(true);
    } else {
        nativeSet(nativeRef(State_app_launcher.launcher_package_updates_closed), true);
    }
    app_block_current_click(app);
}
