import Toybox.Graphics;
import Toybox.Lang;
import Toybox.WatchUi;

(:glance)
class ChecklistGlance extends WatchUi.GlanceView {
    function initialize() {
        GlanceView.initialize();
    }

    function onUpdate(dc as Graphics.Dc) as Void {
        var ready = Server.ready() && Items.all().size() > 0;
        var p = Day.progress(Day.load(Day.today()));
        var h = dc.getHeight();
        var left = Graphics.TEXT_JUSTIFY_LEFT | Graphics.TEXT_JUSTIFY_VCENTER;
        dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_TRANSPARENT);
        dc.drawText(0, h * 0.28, Graphics.FONT_GLANCE, WatchUi.loadResource($.Rez.Strings.AppName) as String, left);
        if (!ready) {
            dc.drawText(0, h * 0.72, Graphics.FONT_GLANCE, WatchUi.loadResource($.Rez.Strings.GlanceSetup) as String, left);
            return;
        }
        dc.setColor(p[0] >= p[1] ? Graphics.COLOR_GREEN : Graphics.COLOR_WHITE, Graphics.COLOR_TRANSPARENT);
        dc.drawText(0, h * 0.72, Graphics.FONT_GLANCE_NUMBER, p[0] + "/" + p[1], left);
    }
}
