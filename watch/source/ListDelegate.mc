import Toybox.Lang;
import Toybox.System;
import Toybox.WatchUi;

// Společné ovládání: UP/DOWN a přejetí posouvá, START potvrzuje.
// Klepnutí uprostřed potvrzuje, nahoře a dole posouvá.
class ListDelegate extends WatchUi.BehaviorDelegate {
    function initialize() {
        BehaviorDelegate.initialize();
    }

    function move(by as Number) as Void {
    }

    function select() as Void {
    }

    function onNextPage() as Boolean {
        move(1);
        return true;
    }

    function onPreviousPage() as Boolean {
        move(-1);
        return true;
    }

    // false: START i klepnutí se zpracují zvlášť níže.
    function onSelect() as Boolean {
        return false;
    }

    function onKey(event as WatchUi.KeyEvent) as Boolean {
        if (event.getKey() == WatchUi.KEY_ENTER) {
            select();
            return true;
        }
        return false;
    }

    function onTap(event as WatchUi.ClickEvent) as Boolean {
        var y = event.getCoordinates()[1].toFloat() / System.getDeviceSettings().screenHeight;
        if (y < 0.34) {
            move(-1);
        } else if (y > 0.66) {
            move(1);
        } else {
            select();
        }
        return true;
    }
}
