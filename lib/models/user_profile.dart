enum UserRole { farmer, buyer, exporter, agent, admin }

class UserProfile {
  final String id; // System-generated Farmer/Buyer ID
  final String mobile;
  final UserRole role;
  String name;
  String state;
  String district;
  String village;
  double landAcres;
  List<String> crops;
  String orgName; // for buyers/exporters

  UserProfile({
    required this.id,
    required this.mobile,
    required this.role,
    this.name = '',
    this.state = '',
    this.district = '',
    this.village = '',
    this.landAcres = 0,
    List<String>? crops,
    this.orgName = '',
  }) : crops = crops ?? [];

  bool get isFarmer => role == UserRole.farmer;
  bool get isRegistered => name.isNotEmpty;

  Map<String, dynamic> toJson() => {
        'id': id,
        'mobile': mobile,
        'role': role.name,
        'name': name,
        'state': state,
        'district': district,
        'village': village,
        'landAcres': landAcres,
        'crops': crops,
        'orgName': orgName,
      };

  factory UserProfile.fromJson(Map<String, dynamic> j) => UserProfile(
        id: j['id'],
        mobile: j['mobile'],
        role: UserRole.values.byName(j['role']),
        name: j['name'] ?? '',
        state: j['state'] ?? '',
        district: j['district'] ?? '',
        village: j['village'] ?? '',
        landAcres: (j['landAcres'] ?? 0).toDouble(),
        crops: List<String>.from(j['crops'] ?? const []),
        orgName: j['orgName'] ?? '',
      );
}
