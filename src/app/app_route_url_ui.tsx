import { InnerBreeze } from "app_types";
import { app_apply_url_route } from "app_route_url";
import { RouterProps, RouterRoute } from "kryon/router_props";
import { Router } from "kryon/tsx/router";
import { app_route_base, app_route_hash, app_route_version } from "route_host";

export function AppRouteFromUrl(
    app: NativeRef<InnerBreeze>,
    props: RouterProps,
    routes: RouterRoute[]
): void {
    let result = <Router
        session={app.ui.session}
        props={props}
        state={app.ui.route_router}
        routes={routes}
        hash={app_route_hash()}
        basePath={app_route_base()}
        routeVersion={app_route_version()}
    />;
    app_apply_url_route(app, props, routes, result);
}
