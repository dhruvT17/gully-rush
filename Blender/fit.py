"""Run in Blender's Scripting workspace. Hide this collection before export.

Rider faces +Y, Z is up. Coordinates are in metres in the bike's local frame.
All guides are viewport-only empties. Existing objects and units are untouched.
"""
import bpy


def create_fit_guide():
    scene = bpy.context.scene
    # Blender units per metre, even if the artist is working at a custom scale.
    scale = 1.0 / scene.unit_settings.scale_length
    guides = bpy.data.collections.new("Gully Rush | Fitting reference | Exclude from export")
    guides.hide_render = True
    scene.collection.children.link(guides)

    def guide(name, center, kind, dimensions, label=False):
        obj = bpy.data.objects.new(name, None)
        guides.objects.link(obj)
        obj.empty_display_type = kind
        obj.empty_display_size = 1
        obj.location = tuple(length * scale for length in center)
        obj.scale = tuple(length * scale for length in dimensions)
        obj.show_in_front = True
        obj.show_name = label
        obj.hide_render = True
        return obj

    def mark(name, location):
        guide(name, location, 'PLAIN_AXES', (0.024,) * 3, label=True)

    # A flattened sphere empty gives a YZ circle with two diameter lines.
    def cross_section(name, center, radius):
        guide(name, center, 'SPHERE', (0.00001, radius, radius))

    mark("Stem clamp centre", (0, 0, 0))
    for side, sign in [('Left', -1), ('Right', 1)]:
        center = (sign * 0.325, -0.035, 0.035)
        mark(side + " grip centre", center)
        guide(side + " grip envelope | 130 x 32 mm", center, 'CUBE',
              (0.065, 0.016, 0.016))
        for end in [-1, 1]:
            pos = (center[0] + end * 0.065, center[1], center[2])
            cross_section(side + " grip end | diameter 32 mm", pos, 0.016)

    axle = (0, 0.2, -0.66)
    mark("Front axle", axle)
    cross_section("Tyre | diameter 740 mm", axle, 0.37)
    mark("Tyre contact", (0, 0.2, -1.03))
    return guides


if __name__ == "__main__":
    create_fit_guide()
