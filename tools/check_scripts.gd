extends SceneTree
## Parses every .gd script in the project and fails if any of them fail to load.
## Run headless via tools/check.sh.


func _init() -> void:
	var failures: Array[String] = []
	var files := _find_gd_files("res://")
	for path in files:
		var script: GDScript = load(path)
		if script == null:
			failures.append(path)

	if failures.size() > 0:
		for path in failures:
			print("PARSE ERROR: ", path)
		printerr(str(failures.size()), " script(s) failed to load.")
		quit(1)
		return

	print(str(files.size()), " script(s) parsed cleanly.")
	quit(0)


func _find_gd_files(dir_path: String) -> Array[String]:
	var results: Array[String] = []
	var dir := DirAccess.open(dir_path)
	if dir == null:
		return results

	dir.list_dir_begin()
	var file_name := dir.get_next()
	while file_name != "":
		if file_name != "." and file_name != "..":
			var full_path := dir_path.path_join(file_name)
			if dir.current_is_dir():
				if file_name != ".godot" and file_name != ".git":
					results.append_array(_find_gd_files(full_path))
			elif file_name.ends_with(".gd"):
				results.append(full_path)
		file_name = dir.get_next()
	dir.list_dir_end()

	return results
