#!/usr/bin/env python3
"""Apply the Godot Mentor built-in editor plugin to Godot 4.7.2 source."""
from pathlib import Path
import sys

HEADER = r'''#pragma once

#include "editor/plugins/editor_plugin.h"

class EditorDock;
class EditorSelection;
class Label;

class GodotMentorEditorPlugin : public EditorPlugin {
	GDCLASS(GodotMentorEditorPlugin, EditorPlugin);

	EditorDock *mentor_dock = nullptr;
	EditorSelection *editor_selection = nullptr;
	Label *selection_title = nullptr;
	Label *selection_body = nullptr;

	void _update_context();
	void _on_tree_entered();
	void _on_tree_exiting();

protected:
	static void _bind_methods() {}

public:
	GodotMentorEditorPlugin();
};
'''
SOURCE = r'''#include "godot_mentor_editor_plugin.h"

#include "core/object/callable_mp.h"
#include "editor/docks/editor_dock.h"
#include "editor/editor_data.h"
#include "editor/editor_node.h"
#include "scene/gui/box_container.h"
#include "scene/gui/label.h"

namespace {
struct MentorNodeHelp {
	const char *class_name;
	const char *summary;
	const char *details;
};

static const MentorNodeHelp NODE_HELP[] = {
	{ "Node", "العقدة هي الوحدة الأساسية لبناء المشاهد في Godot.",
			"تُستخدم لتنظيم العناصر وربطها في شجرة. العقدة وحدها لا ترسم شيئًا بالضرورة؛ أضف نوعًا متخصصًا عندما تحتاج إلى عرض أو حركة أو تفاعل." },
	{ "Node2D", "عقدة أساسية للعناصر الموجودة في مساحة ثنائية الأبعاد.",
			"توفر التحويلات مثل الموقع والدوران والمقياس. تُشتق منها أنواع كثيرة مثل Sprite2D وCamera2D." },
	{ "Sprite2D", "تعرض صورة ثنائية الأبعاد داخل المشهد.",
			"ضع Texture2D في خاصية Texture لعرض الصورة. استخدم Node2D الأب للتحريك والتنظيم، وتحقق من مركز الصورة والمقياس عند ضبط موضعها." },
	{ "CharacterBody2D", "جسم مخصص للشخصيات التي تتحكم بحركتها برمجيًا.",
			"يُستخدم عادةً مع move_and_slide() داخل _physics_process(). اضبط velocity ثم نفّذ الحركة في كل إطار فيزيائي." },
	{ "Area2D", "منطقة تكشف دخول الأجسام والخروج منها أو تداخلها.",
			"تحتاج عادةً إلى CollisionShape2D أو CollisionPolygon2D كابن. استخدم إشارات مثل body_entered وarea_entered للتفاعل." },
	{ "Camera2D", "كاميرا تتحكم بما يظهر من العالم ثنائي الأبعاد.",
			"اجعلها الكاميرا النشطة للمشهد، ثم اضبط حدودها والتنعيم والتمركز. لا تغيّر موقعها عشوائيًا قبل فهم نظام الإحداثيات." },
	{ "Control", "العقدة الأساسية لبناء واجهات المستخدم.",
			"تعتمد على الحاويات والمرتكزات والهوامش لتلائم أحجام الشاشات. استخدم Container لترتيب العناصر بدل تثبيت كل موضع يدويًا." },
	{ "CharacterBody3D", "جسم ثلاثي الأبعاد تتحكم بحركته من السكربت.",
			"يُستخدم غالبًا مع move_and_slide() وvelocity داخل _physics_process(). أضف CollisionShape3D مناسبًا للجسم." },
	{ "Node3D", "عقدة أساسية للعناصر داخل فضاء ثلاثي الأبعاد.",
			"توفر الموقع والدوران والمقياس ثلاثي الأبعاد، وتُستخدم كأساس لبناء الكاميرات والأجسام والعناصر المرئية." },
	{ "RigidBody2D", "جسم ثنائي الأبعاد تحركه المحاكاة الفيزيائية.",
			"تتحكم الفيزياء بحركته. استخدم القوى والاندفاعات بدل تعديل transform باستمرار، وتجنب تغيير خصائصه الفيزيائية خارج الإطار المناسب." },
	{ "RigidBody3D", "جسم ثلاثي الأبعاد تحركه المحاكاة الفيزيائية.",
			"تتحكم الفيزياء بحركته عبر الكتلة والاحتكاك والارتداد والقوى. استخدم apply_central_force أو apply_central_impulse حسب الحالة." },
	{ "AnimationPlayer", "يشغّل مقاطع حركة محفوظة داخل مورد AnimationLibrary.",
			"أنشئ Animation ثم أضف مسارات للخصائص أو استدعاءات الدوال. استخدم play() لتشغيل الحركة من السكربت." },
};

static const MentorNodeHelp *find_help(const String &p_class_name) {
	for (const MentorNodeHelp &entry : NODE_HELP) {
		if (p_class_name == entry.class_name) {
			return &entry;
		}
	}
	return nullptr;
}
} // namespace

GodotMentorEditorPlugin::GodotMentorEditorPlugin() {
	connect("tree_entered", callable_mp(this, &GodotMentorEditorPlugin::_on_tree_entered));
	connect("tree_exiting", callable_mp(this, &GodotMentorEditorPlugin::_on_tree_exiting));
}

void GodotMentorEditorPlugin::_on_tree_entered() {
	VBoxContainer *content = memnew(VBoxContainer);
	content->set_name("مرشد Godot");
	content->set_layout_direction(Control::LAYOUT_DIRECTION_RTL);
	content->set_custom_minimum_size(Size2(260, 180));
	content->set_h_size_flags(Control::SIZE_EXPAND_FILL);
	content->set_v_size_flags(Control::SIZE_EXPAND_FILL);

	Label *heading = memnew(Label);
	heading->set_text("المرشد السياقي");
	heading->set_autowrap_mode(TextServer::AUTOWRAP_WORD_SMART);
	content->add_child(heading);

	selection_title = memnew(Label);
	selection_title->set_text("لم يتم تحديد عقدة");
	selection_title->set_autowrap_mode(TextServer::AUTOWRAP_WORD_SMART);
	content->add_child(selection_title);

	selection_body = memnew(Label);
	selection_body->set_text("حدد عقدة من شجرة المشهد لعرض شرح عربي عنها. هذه النسخة الأولية تشرح أنواع العقد المدعومة.");
	selection_body->set_autowrap_mode(TextServer::AUTOWRAP_WORD_SMART);
	selection_body->set_custom_minimum_size(Size2(240, 100));
	content->add_child(selection_body);

	mentor_dock = memnew(EditorDock);
	mentor_dock->set_title("مرشد Godot");
	mentor_dock->set_layout_key("godot_mentor_contextual");
	mentor_dock->set_default_slot(EditorDock::DOCK_SLOT_RIGHT_UL);
	mentor_dock->add_child(content);
	add_dock(mentor_dock);

	EditorNode *editor = EditorNode::get_singleton();
	if (editor) {
		editor_selection = editor->get_editor_selection();
	}
	if (editor_selection) {
		const Callable callback = callable_mp(this, &GodotMentorEditorPlugin::_update_context);
		if (!editor_selection->is_connected("selection_changed", callback)) {
			editor_selection->connect("selection_changed", callback);
		}
	}
	_update_context();
}

void GodotMentorEditorPlugin::_on_tree_exiting() {
	if (editor_selection) {
		const Callable callback = callable_mp(this, &GodotMentorEditorPlugin::_update_context);
		if (editor_selection->is_connected("selection_changed", callback)) {
			editor_selection->disconnect("selection_changed", callback);
		}
		editor_selection = nullptr;
	}
	if (mentor_dock) {
		remove_dock(mentor_dock);
		mentor_dock->queue_free();
		mentor_dock = nullptr;
	}
	selection_title = nullptr;
	selection_body = nullptr;
}

void GodotMentorEditorPlugin::_update_context() {
	if (!selection_title || !selection_body) {
		return;
	}
	if (!editor_selection) {
		selection_title->set_text("المرشد غير متصل بالمحرر");
		selection_body->set_text("تعذر الوصول إلى اختيار العقد في هذه اللحظة.");
		return;
	}

	const TypedArray<Node> selected_nodes = editor_selection->get_top_selected_nodes();
	if (selected_nodes.is_empty()) {
		selection_title->set_text("لم يتم تحديد عقدة");
		selection_body->set_text("حدد عقدة من شجرة المشهد لعرض شرحها. يمكنك متابعة العمل في مشروعك دون تغيير أي ملف.");
		return;
	}

	Node *node = Object::cast_to<Node>(selected_nodes[0]);
	if (!node) {
		selection_title->set_text("العنصر المحدد غير متاح");
		selection_body->set_text("أعد تحديد العقدة من شجرة المشهد.");
		return;
	}

	const String class_name = node->get_class();
	selection_title->set_text(String("العقدة: ") + String(node->get_name()) + " (" + class_name + ")");
	const MentorNodeHelp *help = find_help(class_name);
	if (help) {
		selection_body->set_text(String(help->summary) + "\n\n" + String(help->details));
	} else {
		selection_body->set_text("هذه عقدة من نوع " + class_name + ". لا تتوفر لها بطاقة شرح مخصصة في هذه النسخة بعد. ستُضاف التغطية تدريجيًا إلى قاعدة المعرفة المحلية.");
	}
}
'''

def replace_once(text: str, old: str, new: str, label: str) -> str:
    if new in text:
        return text
    count = text.count(old)
    if count != 1:
        raise SystemExit(f"Refusing patch: expected one {label} anchor, found {count}.")
    return text.replace(old, new, 1)

def write_idempotent(path: Path, content: str) -> None:
    if path.exists():
        if path.read_text(encoding="utf-8") != content:
            raise SystemExit(f"Refusing to overwrite an existing different file: {path}")
        return
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(content, encoding="utf-8")

def apply(root: Path) -> None:
    register = root / "editor/register_editor_types.cpp"
    if not register.is_file():
        raise SystemExit(f"Not a Godot source tree: missing {register}")
    header_path = root / "editor/plugins/godot_mentor_editor_plugin.h"
    source_path = root / "editor/plugins/godot_mentor_editor_plugin.cpp"
    for candidate in (header_path, source_path):
        if candidate.exists():
            expected = HEADER if candidate == header_path else SOURCE
            if candidate.read_text(encoding="utf-8") != expected:
                raise SystemExit(f"Refusing to overwrite an existing different file: {candidate}")
    text = register.read_text(encoding="utf-8")
    text = replace_once(
        text,
        '#include "editor/editor_undo_redo_manager.h"\n',
        '#include "editor/editor_undo_redo_manager.h"\n#include "editor/plugins/godot_mentor_editor_plugin.h"\n',
        "editor include",
    )
    text = replace_once(
        text,
        "\tEditorPlugins::add_by_type<AudioStreamRandomizerEditorPlugin>();\n",
        "\tEditorPlugins::add_by_type<AudioStreamRandomizerEditorPlugin>();\n\tEditorPlugins::add_by_type<GodotMentorEditorPlugin>();\n",
        "built-in plugin registration",
    )
    register.write_text(text, encoding="utf-8")
    write_idempotent(header_path, HEADER)
    write_idempotent(source_path, SOURCE)
    print("Godot Mentor built-in editor plugin applied successfully.")

if __name__ == "__main__":
    apply(Path(sys.argv[1]) if len(sys.argv) > 1 else Path("godot-source"))
