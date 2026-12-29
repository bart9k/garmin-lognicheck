import Toybox.Graphics;
import Toybox.WatchUi;

// Číslo verze a adresa nápovědy. Zavře ji BACK, START i klepnutí.
class AboutView extends WatchUi.View {
    function initialize() {
        View.initialize();
    }

    function onUpdate(dc as Graphics.Dc) as Void {
        Draw.message(dc, Text.get($.Rez.Strings.AppName),
            Text.fill($.Rez.Strings.Version, [Text.get($.Rez.Strings.AppVersion)]) + "\n" + Text.get($.Rez.Strings.HelpUrl));
    }
}

class AboutDelegate extends ListDelegate {
    function initialize() {
        ListDelegate.initialize();
    }

    function select() as Void {
        WatchUi.popView(WatchUi.SLIDE_DOWN);
    }
}
