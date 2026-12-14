/* Swift Theme — app picker in the dock

   Frappe 16's dock (#desk-dock) only shows the modules of the app the
   sidebar is in, and leaving that app means going back to /desk. This adds
   an "Apps" tile under the dock's logo:

     1. Apps tile  -> the dock lists every app the user can open.
     2. Pick one   -> the dock lists that app's modules (nothing navigates yet).
     3. Pick a module -> Frappe's own open_dock_entry: the sidebar
        (.body-sidebar-container) switches to that module and shows its menu.

   The picked app is only a preview. Any navigation drops it, so the dock
   goes back to following the page on screen.

   Wraps frappe.ui.Dock at load, as swift-user-menu.js does with the Sidebar:
   this bundle loads after Frappe's desk bundle and before any dock exists. */

(function () {
    if (!(window.frappe && frappe.ui && frappe.ui.Dock)) return;

    var Dock = frappe.ui.Dock;
    if (Dock.prototype.__swiftDockApps) return;
    Dock.prototype.__swiftDockApps = true;

    var make = Dock.prototype.make;
    var refresh = Dock.prototype.refresh;

    // Apps that have something to put in the dock, companion apps folded
    // into their host the way Frappe's rail does.
    function listApps(sidebar) {
        return (frappe.boot.app_data || []).filter(function (app) {
            if (sidebar.rail_host_for(app.app_name) !== app.app_name) return false;
            return sidebar.collect_dock_entries(app).length > 0;
        });
    }

    Dock.prototype.make = function () {
        make.apply(this, arguments);
        var me = this;
        me.swift_view = "modules";
        me.swift_picked_app = null;

        me.$swift_toggle = $(
            '<div class="swift-dock-apps">' +
                '<button class="dock-item swift-dock-apps-toggle" aria-expanded="false"></button>' +
            "</div>"
        ).insertAfter(me.$dock.find(".dock-logo"));
        me.$swift_button = me.$swift_toggle.find("button");
        me.$swift_button.on("click", function () {
            me.swift_set_view(me.swift_view === "apps" ? "modules" : "apps");
        });
        me.swift_tooltip = new frappe.ui.Tooltip(me.$swift_button[0], {
            text: __("Apps"),
            side: "right",
            delay: 0,
            offset: 10,
            class: "es-tooltip--plain",
        });
        me.swift_paint_toggle();

        // Any navigation ends the preview; Frappe's own refresh follows.
        frappe.router && frappe.router.on("change", function () {
            me.swift_picked_app = null;
            me.swift_view = "modules";
            me.swift_paint_toggle();
        });
    };

    Dock.prototype.swift_paint_toggle = function () {
        var apps = this.swift_view === "apps";
        this.$swift_button
            .toggleClass("active", apps)
            .attr("aria-expanded", String(apps))
            .attr("aria-label", apps ? __("Back to modules") : __("Apps"))
            .html(frappe.utils.icon(apps ? "arrow-left" : "layout-grid", "md"));
        this.$dock.toggleClass("swift-dock-apps-view", apps);
    };

    Dock.prototype.swift_set_view = function (view) {
        this.swift_view = view;
        this.swift_paint_toggle();
        this.rendered = null; // make Frappe redraw the modules next time
        this.refresh();
    };

    Dock.prototype.swift_pick_app = function (app) {
        this.swift_picked_app = app;
        this.swift_set_view("modules");
    };

    Dock.prototype.refresh = function () {
        var sidebar = this.sidebar;
        var picked = this.swift_picked_app;

        if (picked) {
            // Frappe reads the app from the sidebar; answer with the pick
            // for the length of the call. An own property shadows the
            // prototype's method and deleting it restores it.
            sidebar.get_sidebar_app = function () { return picked; };
            try {
                refresh.apply(this, arguments);
            } finally {
                delete sidebar.get_sidebar_app;
            }
        } else {
            refresh.apply(this, arguments);
        }

        if (this.swift_view === "apps" && this.enabled) this.swift_render_apps();
    };

    Dock.prototype.swift_render_apps = function () {
        var me = this;
        var current = me.app && me.app.app_name;

        me.tooltips.forEach(function (tip) { tip.destroy(); });
        me.tooltips = [];
        me.$items.empty();
        me.rendered = null;

        listApps(me.sidebar).forEach(function (app) {
            var logo = frappe.utils.app_logo(app);
            var active = app.app_name === current;
            var $item = $(
                '<button class="dock-item swift-dock-app' + (active ? " active" : "") + '"' +
                    ' aria-label="' + frappe.utils.escape_html(logo.title) + '"' +
                    (active ? ' aria-current="true"' : "") + ">" +
                    '<span class="dock-item-icon">' + logo.icon + "</span>" +
                    '<span class="dock-item-label">' + frappe.utils.escape_html(logo.title) + "</span>" +
                "</button>"
            );
            me.name_tile($item, logo.title);
            $item.on("click", function () { me.swift_pick_app(app); });
            me.$items.append($item);
        });

        me.$items.find(".dock-item").first().trigger("focus");
    };
})();
