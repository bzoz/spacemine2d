// Most między symulacją Spacemine (C++, sąsiednie repo) a grą 2D w JavaScripcie.
// Teksty i JSON idą przez char*, odczyty co klatkę przez tablicę double.
#include <emscripten.h>

#include <algorithm>
#include <cmath>
#include <cstdlib>
#include <map>
#include <memory>
#include <string>
#include <vector>

#include "spacemine/assembly.h"
#include "spacemine/hull.h"
#include "spacemine/json.h"
#include "spacemine/ship.h"
#include "spacemine/snapshot.h"
#include "spacemine/world.h"

using namespace sm;
using json::Value;

namespace {
const std::string kData = "/data";
std::unique_ptr<World> W;
Value file_, hull_;
std::map<std::string, int> rooms_;
std::string out_;
std::vector<Signal> sigs_;
std::vector<double> vals_;
double pose_[64];
RcsCommand want_;          // drążek w osiach ekranu: x = wzdłuż orbity, z = od Ziemi
bool screen_ = true;
double jets_kg_ = 0;

Value str(const std::string& s) { return Value::make_string(s); }
Value num(double d) { return Value::make_number(std::isfinite(d) ? d : 0); }
Value vec(const Vec3& v) { return Value::make_array({num(v.x), num(v.y), num(v.z)}); }
const char* give(std::string s) { out_ = std::move(s); return out_.c_str(); }
const char* fail(const std::exception& e) {
    return give(json::dump(Value::make_object({{"error", str(e.what())}})));
}

// Osie płaszczyzny gry (obracają się z orbitą): x wzdłuż lotu, z od planety, n prostopadła.
struct Frame { Vec3 x, z, n; };
Frame frame() {
    const Vec3 up = W->station.com_position.normalized();
    const Vec3 n = W->orbit.normal();
    return {cross(n, up).normalized(), up, n};
}

// Gra jest płaska: statek nie opuszcza płaszczyzny orbity, a obraca się tylko w pochyleniu.
void flatten() {
    Ship& s = W->ship;
    if (s.docking.state != Ship::Docking::State::Free) return;
    const Vec3 n = W->orbit.normal();
    s.state.com_position = s.state.com_position - n * dot(s.state.com_position - W->station.com_position, n);
    s.state.com_velocity = s.state.com_velocity - n * dot(s.state.com_velocity - W->station.com_velocity, n);
    s.state.angular_velocity = s.state.orientation.unrotate(n * dot(s.state.orientation.rotate(s.state.angular_velocity), n));
    Vec3 nose = s.state.orientation.rotate({1, 0, 0});
    nose = (nose - n * dot(nose, n)).normalized();
    const Vec3 roof0 = s.state.orientation.rotate({0, 0, 1});
    Vec3 side = n;
    if (dot(cross(nose, side), roof0) < 0) side = n * -1.0;
    s.state.orientation = Quat::from_basis(nose, side, cross(nose, side));
}

void build(const std::string& text, bool carry) {
    const Value f = json::parse(text);
    Ship ship = Ship::from_json(compile_assembly(f, kData));
    const Value hull = load_hull(f, kData);
    const auto rooms = room_of_sections(hull);
    if (carry && W) {
        carry_ship(ship, W->ship, rooms_, rooms);
        ship.stick = W->ship.stick;
        W->ship = std::move(ship);
    } else {
        W = std::make_unique<World>();
        W->ship = std::move(ship);
        // Bryła stacji w płaszczyźnie gry (taka sama jest rysowana w src/lot.js; pudła, bo końce walców są zaokrąglone i zasłaniały port): kadłub, szyja portu, dwa skrzydła paneli.
        W->station_port.bodies = {{{-7.4, -2, -2}, {8, 2, 2}, 0, true}, {{-8.6, -0.8, -0.8}, {-7.4, 0.8, 0.8}, 0, true},
                                  {{1.8, -1, 2}, {2.2, 1, 11}, 0, true}, {{1.8, -1, -11}, {2.2, 1, -2}, 0, true}};
        W->place_in_orbit(400e3, 60);
    }
    file_ = f; hull_ = hull; rooms_ = rooms;
}
const PanelItem* item(const std::string& ref) {
    const size_t at = ref.rfind(':');
    for (const Panel& p : W->ship.panels)
        if (p.id == ref.substr(0, at))
            for (const PanelItem& i : p.items)
                if (i.id == ref.substr(at + 1)) return &i;
    return nullptr;
}
}  // namespace

extern "C" {

EMSCRIPTEN_KEEPALIVE const char* most_file(const char* path) {
    try { return give(json::dump(json::parse_file(kData + "/" + path))); } catch (const std::exception& e) { return fail(e); }
}

// carry = 1: ten sam statek po przebudowie, stan przechodzi. Zwraca {} albo {"error"}.
EMSCRIPTEN_KEEPALIVE const char* most_build(const char* text, int carry) {
    try { build(text, carry != 0); return give("{}"); } catch (const std::exception& e) { return fail(e); }
}

EMSCRIPTEN_KEEPALIVE const char* most_layout() {
    try {
        std::vector<Value> panels, jets, ports;
        for (const Panel& p : W->ship.panels) {
            std::vector<Value> items;
            for (const PanelItem& i : p.items) {
                std::vector<Value> s, pos, v;
                for (const auto& x : i.signals) s.push_back(str(x));
                for (const auto& x : i.positions) pos.push_back(str(x));
                for (double x : i.values) v.push_back(num(x));
                items.push_back(Value::make_object({{"id", str(i.id)}, {"type", str(i.type)}, {"label", str(i.label)},
                    {"control", str(i.control)}, {"signals", Value::make_array(s)}, {"positions", Value::make_array(pos)},
                    {"values", Value::make_array(v)}, {"min", num(i.min)}, {"max", num(i.max)}, {"color", str(i.color)}}));
            }
            panels.push_back(Value::make_object({{"id", str(p.id)}, {"title", str(p.title)}, {"items", Value::make_array(items)}}));
        }
        for (const Thruster& t : W->ship.thrusters)
            jets.push_back(Value::make_object({{"id", str(t.id)}, {"at", vec(t.position_body)}, {"dir", vec(t.thrust_dir)}}));
        for (const auto& p : W->ship.docking.ports)
            ports.push_back(Value::make_object({{"id", str(p.id)}, {"at", vec(p.port.position)}, {"axis", vec(p.port.axis)}}));
        return give(json::dump(Value::make_object({{"panels", Value::make_array(panels)}, {"jets", Value::make_array(jets)},
            {"ports", Value::make_array(ports)}, {"hull", hull_}, {"ship", file_}})));
    } catch (const std::exception& e) { return fail(e); }
}

// Lista nazw rozdzielonych \n. Nieznana nazwa daje stale NaN, żeby jeden brak nie psuł reszty.
EMSCRIPTEN_KEEPALIVE int most_watch(const char* names) {
    sigs_.clear();
    std::string all = names, n;
    size_t from = 0;
    while (from < all.size()) {
        size_t to = all.find('\n', from);
        if (to == std::string::npos) to = all.size();
        try { sigs_.push_back(Ship::resolve_signal(W->ship, all.substr(from, to - from))); }
        catch (const std::exception&) { sigs_.push_back([](const Ship&) { return NAN; }); }
        from = to + 1;
    }
    vals_.assign(sigs_.size() + 1, 0);
    return static_cast<int>(sigs_.size());
}
EMSCRIPTEN_KEEPALIVE double* most_read() {
    for (size_t i = 0; i < sigs_.size(); ++i) vals_[i] = sigs_[i](W->ship);
    return vals_.data();
}
EMSCRIPTEN_KEEPALIVE double most_get(const char* name) {
    try { return W->ship.read(name); } catch (const std::exception&) { return NAN; }
}
EMSCRIPTEN_KEEPALIVE int most_set(const char* control, double v) {
    try { W->ship.set(control, v); return 1; } catch (const std::exception&) { return 0; }
}
EMSCRIPTEN_KEEPALIVE int most_item(const char* ref, double v) {
    const PanelItem* i = item(ref);
    return i && !i->control.empty() ? most_set(i->control.c_str(), v) : 0;
}
EMSCRIPTEN_KEEPALIVE int most_inject(const char* unit, const char* fault) {
    try { W->ship.inject(unit, fault); return 1; } catch (const std::exception&) { return 0; }
}
// Usterki modułu: tekst "jednostka fault" po jednej w wierszu. fix = 1: od razu wymienia te jednostki.
EMSCRIPTEN_KEEPALIVE const char* most_faults(const char* module, int fix) {
    try {
        std::string s;
        for (const UnitFault& f : W->ship.faults_of(module)) {
            s += f.unit + " " + f.fault + "\n";
            if (fix) W->ship.replace_unit(f.unit);
        }
        return give(s);
    } catch (const std::exception&) { return give(""); }
}

// Zapis gry: stan wszystkich układów. Miejsce i ruch statku zapisuje strona (most_pose, most_place).
EMSCRIPTEN_KEEPALIVE const char* most_state() {
    try { return give(json::dump(ship_state(W->ship, false))); } catch (const std::exception& e) { return fail(e); }
}
EMSCRIPTEN_KEEPALIVE int most_apply(const char* text) {
    const RigidBodyState at = W->ship.state;
    int ok = 1;
    try { apply_ship_state(W->ship, json::parse(text)); } catch (const std::exception&) { ok = 0; }
    W->ship.state = at;
    W->ship.docking.state = Ship::Docking::State::Free;
    return ok;
}

EMSCRIPTEN_KEEPALIVE void most_stick(double x, double z, double pitch_up, int screen) {
    want_.translate = {x, 0, z};
    want_.rotate = {0, -pitch_up, 0};
    screen_ = screen != 0;
}

EMSCRIPTEN_KEEPALIVE void most_advance(int ms) {
    for (int done = 0; done < ms; done += 10) {
        RcsCommand c = want_;
        if (screen_) {
            const Frame f = frame();
            const Vec3 b = W->ship.state.orientation.unrotate(f.x * want_.translate.x + f.z * want_.translate.z);
            // Dysze są tylko włączone albo wyłączone, więc skos do osi statku dzielimy czasem: słabsza oś pulsuje.
            const double m = std::max({std::fabs(b.x), std::fabs(b.z), 1e-9});
            const double faza = std::fmod(W->time, 0.2) / 0.2;
            const auto os = [&](double v) { return std::fabs(v) / m > faza + 0.04 ? std::copysign(1.0, v) : 0.0; };
            c.translate = std::fabs(b.x) + std::fabs(b.z) > 0.1 ? Vec3{os(b.x), 0, os(b.z)} : Vec3{};
        }
        W->ship.stick = c;
        const int n = std::min(10, ms - done);
        for (int i = 0; i < n; ++i) W->step();
        flatten();
    }
}

EMSCRIPTEN_KEEPALIVE void most_undock() { W->ship.docking.release = true; }

// Statek `ahead` m wzdłuż orbity i `up` m nad stacją, nos pod kątem `pitch` (stopnie), w spoczynku.
EMSCRIPTEN_KEEPALIVE void most_place(double ahead, double up, double pitch) {
    const Frame f = frame();
    const double a = pitch * 0.017453292519943295;
    Ship& s = W->ship;
    s.docking.state = Ship::Docking::State::Free;
    const Vec3 nose = f.x * std::cos(a) + f.z * std::sin(a), roof = f.z * std::cos(a) - f.x * std::sin(a);
    const Vec3 rate = f.n * W->orbit.rate();
    const Vec3 at = f.x * ahead + f.z * up;
    s.state.com_position = W->station.com_position + at;
    s.state.com_velocity = W->station.com_velocity + cross(rate, at);
    s.state.orientation = Quat::from_basis(nose, cross(roof, nose), roof);
    s.state.angular_velocity = s.state.orientation.unrotate(rate);
}

// 0 x, 1 z (początek kadłuba względem stacji, m), 2 kąt nosa (rad), 3 vx, 4 vz (m/s), 5 obrót (stopnie/s),
// 6 stan dokowania 0..2, 7 odległość pierścieni, 8 z boku, 9 zbliżanie, 10 skos (stopnie), 11 odmowa,
// 12 masa, 13 czas, 14 x i 15 z portu stacji, 16 światło słońca, 17 odbicia, 18 stuknięcia, 19.. ciąg kolejnych dysz (N)
EMSCRIPTEN_KEEPALIVE double* most_pose() {
    const Ship& s = W->ship;
    const Frame f = frame();
    const MassProperties mp = s.mass_properties();
    const Vec3 r = hull_origin_world(s.state, mp) - W->station.com_position;
    const Vec3 v = s.state.com_velocity - W->station.com_velocity - cross(f.n * W->orbit.rate(), s.state.com_position - W->station.com_position);
    const Vec3 nose = s.state.orientation.rotate({1, 0, 0});
    const Vec3 roof = s.state.orientation.rotate({0, 0, 1});
    const double turn = dot(s.state.orientation.rotate(s.state.angular_velocity), f.n) - W->orbit.rate();
    const double sign = dot(cross(f.x, f.z), f.n) > 0 ? 1 : -1;
    const Vec3 sp = W->station.orientation.rotate(W->station_port.position);
    const auto& d = s.docking;
    double* p = pose_;
    std::fill(p, p + 64, 0.0);
    p[0] = dot(r, f.x); p[1] = dot(r, f.z);
    p[2] = std::atan2(dot(nose, f.z), dot(nose, f.x));
    p[3] = dot(v, f.x); p[4] = dot(v, f.z);
    p[5] = sign * turn * 57.29577951308232;
    p[6] = static_cast<int>(d.state); p[7] = d.distance; p[8] = d.lateral; p[9] = d.closing; p[10] = d.tilt * 57.29577951308232;
    p[11] = static_cast<int>(d.refused); p[12] = mp.mass; p[13] = W->time;
    p[14] = dot(sp, f.x); p[15] = dot(sp, f.z); p[16] = s.sunlight; p[17] = d.bounces; p[18] = d.knocks;
    (void)roof;
    for (size_t i = 0; i < s.thrusters.size() && i < 40; ++i) p[19 + i] = s.thruster_firing(static_cast<int>(i)) ? s.thrusters[i].last_thrust : 0;
    return p;
}
}
