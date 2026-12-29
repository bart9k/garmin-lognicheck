import Toybox.Graphics;
import Toybox.Lang;
import Toybox.System;
import Toybox.WatchUi;

// Výběr hodnoty na škále. BACK odejde bez uložení (výchozí chování systému).
class ScaleView extends WatchUi.View {
    private var _main as MainView;
    private var _item as Dictionary;
    private var _value as Number;

    function initialize(main as MainView, item as Dictionary) {
        View.initialize();
        _main = main;
        _item = item;
        _value = item["start"] as Number;
    }

    function change(by as Number) as Void {
        var v = _value + by;
        if (v >= (_item["min"] as Number) && v <= (_item["max"] as Number)) {
            _value = v;
            WatchUi.requestUpdate();
        }
    }

    function save() as Void {
        var name = _item["name"] as String;
        var result = Actions.logScale(_item, _value, Day.today());
        WatchUi.popView(WatchUi.SLIDE_RIGHT);
        _main.confirm(result, name + ": " + _value + "/" + _item["max"]);
    }

    function onUpdate(dc as Graphics.Dc) as Void {
        var w = dc.getWidth();
        var h = dc.getHeight();
        var small = [Graphics.FONT_SMALL, Graphics.FONT_TINY, Graphics.FONT_XTINY] as Array<Graphics.FontDefinition>;
        // Hodinky bez tlačítek UP a DOWN (Venu, vívoactive) nemají ani popsané START, ovládají se dotykem.
        var up = System.getDeviceSettings().inputButtons & System.BUTTON_INPUT_UP;
        var hint = up == 0 ? $.Rez.Strings.SaveHintTouch : $.Rez.Strings.SaveHint;
        Draw.clear(dc);
        Draw.text(dc, 0.17, 0.72, small, Graphics.COLOR_WHITE, _item["name"] as String);
        Draw.text(dc, 0.50, 0.50, [Graphics.FONT_NUMBER_HOT, Graphics.FONT_NUMBER_MEDIUM] as Array<Graphics.FontDefinition>,
            Graphics.COLOR_WHITE, _value.toString());
        Draw.text(dc, 0.88, 0.56, [Graphics.FONT_XTINY] as Array<Graphics.FontDefinition>, Graphics.COLOR_LT_GRAY, Text.get(hint));

        // Dílky škály, vyplněné do vybrané hodnoty.
        var min = _item["min"] as Number;
        var max = _item["max"] as Number;
        var step = max - min > 7 ? w * 0.70 / (max - min) : w * 0.10;
        var x = w / 2 - step * (max - min) / 2;
        for (var v = min; v <= max; v++) {
            dc.setColor(v <= _value ? Graphics.COLOR_BLUE : Graphics.COLOR_DK_GRAY, Graphics.COLOR_TRANSPARENT);
            dc.fillCircle(x + step * (v - min), h * 0.76, w * 0.025);
        }
    }
}

class ScaleDelegate extends ListDelegate {
    private var _view as ScaleView;

    function initialize(view as ScaleView) {
        ListDelegate.initialize();
        _view = view;
    }

    // UP zvyšuje, DOWN snižuje.
    function move(by as Number) as Void {
        _view.change(-by);
    }

    function select() as Void {
        _view.save();
    }

    // Klepnutí na nápovědu dole také uloží.
    function onTap(event as WatchUi.ClickEvent) as Boolean {
        if (event.getCoordinates()[1].toFloat() / System.getDeviceSettings().screenHeight > 0.82) {
            select();
            return true;
        }
        return ListDelegate.onTap(event);
    }
}

class NotesView extends WatchUi.View {
    private var _main as MainView;
    private var _item as Dictionary;
    private var _texts as Array<String>;
    private var _index as Number = 0;

    function initialize(main as MainView, item as Dictionary) {
        View.initialize();
        _main = main;
        _item = item;
        _texts = item["texts"] as Array<String>;
    }

    function move(by as Number) as Void {
        _index = (_index + by + _texts.size()) % _texts.size();
        WatchUi.requestUpdate();
    }

    function save() as Void {
        var text = _texts[_index];
        var result = Actions.logNote(_item, text, Day.today());
        WatchUi.popView(WatchUi.SLIDE_RIGHT);
        _main.confirm(result, text);
    }

    function onUpdate(dc as Graphics.Dc) as Void {
        var rows = [] as Array<Array>;
        for (var i = 0; i < _texts.size(); i++) {
            rows.add([_texts[i], "", Graphics.COLOR_WHITE]);
        }
        Draw.list(dc, _item["name"] as String, rows, _index, "");
    }
}

class NotesDelegate extends ListDelegate {
    private var _view as NotesView;

    function initialize(view as NotesView) {
        ListDelegate.initialize();
        _view = view;
    }

    function move(by as Number) as Void {
        _view.move(by);
    }

    function select() as Void {
        _view.save();
    }
}
