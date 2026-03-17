double? asDouble(dynamic value) {
  if (value == null) {
    return null;
  }
  if (value is num) {
    return value.toDouble();
  }
  return double.tryParse(value.toString());
}

int? asInt(dynamic value) {
  if (value == null) {
    return null;
  }
  if (value is int) {
    return value;
  }
  if (value is num) {
    return value.toInt();
  }
  return int.tryParse(value.toString());
}

bool? asBool(dynamic value) {
  if (value == null) {
    return null;
  }
  if (value is bool) {
    return value;
  }
  final normalized = value.toString().trim().toLowerCase();
  if (normalized == 'true') {
    return true;
  }
  if (normalized == 'false') {
    return false;
  }
  return null;
}

String? asString(dynamic value) {
  if (value == null) {
    return null;
  }
  final text = value.toString().trim();
  return text.isEmpty ? null : text;
}

List<String> asStringList(dynamic value) {
  if (value is List) {
    return value
        .map((item) => item.toString())
        .where((item) => item.trim().isNotEmpty)
        .toList();
  }
  return const [];
}

Map<String, dynamic> asMap(dynamic value) {
  if (value is Map<String, dynamic>) {
    return value;
  }
  if (value is Map) {
    return value.map((key, dynamic entry) => MapEntry(key.toString(), entry));
  }
  return const <String, dynamic>{};
}

int? normalizeTimestampMs(dynamic value) {
  final number = asInt(value);
  if (number != null) {
    return number.abs() < 100000000000 ? number * 1000 : number;
  }

  final text = asString(value);
  if (text == null) {
    return null;
  }

  final maybeInt = int.tryParse(text);
  if (maybeInt != null) {
    return maybeInt.abs() < 100000000000 ? maybeInt * 1000 : maybeInt;
  }

  final date = DateTime.tryParse(text);
  return date?.millisecondsSinceEpoch;
}
