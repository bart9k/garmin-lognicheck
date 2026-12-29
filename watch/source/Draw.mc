import Toybox.Graphics;
import Toybox.Lang;

// Společné kreslení. Všechny pozice jsou podíly rozměrů displeje.
module Draw {
    const CENTER = Graphics.TEXT_JUSTIFY_CENTER | Graphics.TEXT_JUSTIFY_VCENTER;

    // Text na střed největším písmem, které se vejde do dané části šířky. Příliš dlouhý se zkrátí.
    function text(dc as Graphics.Dc, y as Float, width as Float, fonts as Array<Graphics.FontDefinition>,
                  color as Graphics.ColorType, s as String) as Void {
        var font = fonts[0];
        var max = dc.getWidth() * width;
        for (var i = 0; i < fonts.size(); i++) {
            font = fonts[i];
            if (dc.getTextWidthInPixels(s, font) <= max) {
                break;
            }
        }
        var shown = s;
        for (var n = s.length() - 1; n > 0 && dc.getTextWidthInPixels(shown, font) > max; n--) {
            shown = s.substring(0, n) + "…";
        }
        dc.setColor(color, Graphics.COLOR_TRANSPARENT);
        dc.drawText(dc.getWidth() / 2, dc.getHeight() * y, font, shown, CENTER);
    }

    function clear(dc as Graphics.Dc) as Void {
        dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_BLACK);
        dc.clear();
    }

    // Zpráva přes celý displej: nadpis a pod ním zalomený text.
    function message(dc as Graphics.Dc, title as String, body as String) as Void {
        clear(dc);
        text(dc, 0.22, 0.75, [Graphics.FONT_SMALL, Graphics.FONT_TINY, Graphics.FONT_XTINY] as Array<Graphics.FontDefinition>,
            Graphics.COLOR_YELLOW, title);
        var w = (dc.getWidth() * 0.84).toNumber();
        var h = (dc.getHeight() * 0.50).toNumber();
        var font = Graphics.FONT_TINY;
        var wrapped = Graphics.fitTextToArea(body, font, w, h, false);
        if (wrapped == null) {
            font = Graphics.FONT_XTINY;
            wrapped = Graphics.fitTextToArea(body, font, w, h, true);
        }
        dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_TRANSPARENT);
        dc.drawText(dc.getWidth() / 2, dc.getHeight() * 0.56, font, wrapped == null ? body : wrapped, CENTER);
    }

    // Seznam s vybranou položkou uprostřed. Řádek = [název, popisek, barva popisku].
    function list(dc as Graphics.Dc, title as String, rows as Array<Array>, index as Number, footer as String) as Void {
        var w = dc.getWidth();
        var h = dc.getHeight();
        var small = [Graphics.FONT_TINY, Graphics.FONT_XTINY] as Array<Graphics.FontDefinition>;
        clear(dc);
        text(dc, 0.10, 0.55, small, Graphics.COLOR_LT_GRAY, title);
        if (index > 0) {
            text(dc, 0.25, 0.75, small, Graphics.COLOR_LT_GRAY, rows[index - 1][0] as String);
        }
        if (index < rows.size() - 1) {
            text(dc, 0.75, 0.75, small, Graphics.COLOR_LT_GRAY, rows[index + 1][0] as String);
        }
        dc.setColor(Graphics.COLOR_DK_GRAY, Graphics.COLOR_TRANSPARENT);
        dc.setPenWidth(2);
        dc.drawLine(w * 0.08, h * 0.34, w * 0.92, h * 0.34);
        dc.drawLine(w * 0.08, h * 0.66, w * 0.92, h * 0.66);

        var row = rows[index];
        var sub = row[1] as String;
        text(dc, sub.length() == 0 ? 0.50 : 0.44, 0.90,
            [Graphics.FONT_MEDIUM, Graphics.FONT_SMALL, Graphics.FONT_TINY, Graphics.FONT_XTINY] as Array<Graphics.FontDefinition>,
            Graphics.COLOR_WHITE, row[0] as String);
        if (sub.length() > 0) {
            text(dc, 0.57, 0.80, small, row[2] as Graphics.ColorType, sub);
        }
        text(dc, 0.89, 0.50, [Graphics.FONT_XTINY] as Array<Graphics.FontDefinition>, Graphics.COLOR_YELLOW, footer);
    }
}
