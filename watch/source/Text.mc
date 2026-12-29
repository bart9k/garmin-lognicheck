import Toybox.Application;
import Toybox.Lang;

// Texty v jazyce hodinek (resources, resources-ces…).
module Text {
    function get(id as ResourceId) as String {
        return Application.loadResource(id) as String;
    }

    function fill(id as ResourceId, values as Array) as String {
        return Lang.format(get(id), values);
    }
}
