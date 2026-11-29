import * as App from "kryon/app";
import { Rectangle } from "kryon/geometry";
import { Session } from "kryon/session";
import { Option } from "kryon/dropdown";
import { SegmentOption } from "kryon/segmented_control";
import { Box } from "kryon/tsx/box";
import { Button } from "kryon/tsx/button";
import { Dropdown } from "kryon/tsx/dropdown";
import { Image } from "kryon/tsx/image";
import { SegmentedControl } from "kryon/tsx/segmented_control";
import { Slider } from "kryon/tsx/slider";
import { Text } from "kryon/tsx/text";
import { Toggle } from "kryon/tsx/toggle";
import { Vec } from "std/vec";
import * as Model from "preview_model";

// Retain the option storage while its practice remains selected. Labels borrow
// the native library, which outlives the window and all retained widget nodes.
let itemOptions: Vec<Option> = nativeInit<Vec<Option>>({});
let optionsPractice: s32 = s32(-1);

function PrepareItems(practice: s32): void {
    if (optionsPractice !== practice) {
        VecResize(itemOptions, s64(0));
        for (let index = s32(0); index < Model.PreviewItemsCount(); index += s32(1)) {
            const option: Option = {key: u64(index) + u64(1), label: Model.PreviewItemLabel(index)};
            VecPush(itemOptions, option);
        }
        optionsPractice = practice;
    }
}

function Controls(session: Session, panel: Rectangle): void {
    const x = panel.x + float32(20);
    const width = panel.width - float32(40);
    let y = panel.y + float32(18);
    let view = Model.PreviewRead();

    <Text session={session} props={{key: u64(10), bounds: {x: x, y: y, width: width, height: 30},
        text: "Figure preview", size: s32(22)}}/>;
    y += float32(42);

    const practices: [SegmentOption, SegmentOption, SegmentOption, SegmentOption] = [
        {key: u64(1), label: "Tai Chi"},
        {key: u64(2), label: "Sun"},
        {key: u64(3), label: "Workout"},
        {key: u64(4), label: "Astral"}
    ];
    const practice = SegmentedControl({session: session, props: {key: u64(11),
        bounds: {x: x, y: y, width: width, height: 40},
        selected_index: view.practice, has_selection: true}, options: nativeSlice(practices)});
    if (practice.changed) {
        Model.PreviewChoosePractice(practice.selected_index);
        view = Model.PreviewRead();
    }
    y += float32(52);

    PrepareItems(view.practice);
    const item = Dropdown({session: session, props: {key: u64(12),
        bounds: {x: x, y: y, width: width, height: 40}, selected_index: view.item},
        options: nativeSlice(itemOptions)});
    if (item.changed) {
        Model.PreviewChooseItem(item.selected_index);
        view = Model.PreviewRead();
    }
    y += float32(54);

    if (Button({session: session, props: {key: u64(13),
        bounds: {x: x, y: y, width: width * float32(0.48), height: 40},
        label: view.playing ? "Pause" : "Play"}})) {
        Model.PreviewTogglePlayback();
        view = Model.PreviewRead();
    }
    if (Button({session: session, props: {key: u64(14),
        bounds: {x: x + width * float32(0.52), y: y, width: width * float32(0.48), height: 40},
        label: "Front view"}})) {
        Model.PreviewFrontView();
    }
    y += float32(54);

    // Formatting uses bounded native buffers; the retained control keeps one
    // identity while its displayed value changes.
    const time = Slider({session: session, props: {key: u64(15),
        bounds: {x: x, y: y, width: width, height: 56}, label: "Time",
        value_text: Model.PreviewTimeLabel(), value: float32(view.seconds),
        min: 0, max: float32(Model.PreviewDurationNow())}});
    if (time.changed) {
        Model.PreviewSeek(time.value);
    }
    y += float32(62);

    const speed = Slider({session: session, props: {key: u64(16),
        bounds: {x: x, y: y, width: width, height: 64}, label: "Speed",
        value_text: Model.PreviewSpeedLabel(), value: float32(view.speed), min: 0.05, max: 2}});
    if (speed.changed) {
        Model.PreviewSetSpeed(speed.value);
    }
    y += float32(62);

    const people: [SegmentOption, SegmentOption] = [
        {key: u64(1), label: "Woman"}, {key: u64(2), label: "Man"}
    ];
    const person = SegmentedControl({session: session, props: {key: u64(29),
        bounds: {x: x, y: y, width: width, height: 40},
        selected_index: view.man ? s32(1) : s32(0), has_selection: true}, options: nativeSlice(people)});
    if (person.changed) {
        Model.PreviewChoosePerson(person.selected_index);
    }
    y += float32(50);

    const flat = Toggle({session: session, props: {key: u64(23),
        bounds: {x: x, y: y, width: width, height: 40},
        label: "Current flat figure", value: view.current}});
    if (flat.changed) {
        Model.PreviewSetFlatFigure(flat.value);
    }
    y += float32(56);

    let note = "The figures are pixiv's CC0 VRoid sample models.";
    if (!Model.PreviewFigureLoaded()) {
        note = "The figure could not be loaded.";
    }
    if (Model.PreviewStageFailed()) {
        note = "The stage could not be painted.";
    }
    <Text session={session} props={{key: u64(21), bounds: {x: x, y: y, width: width, height: 66},
        text: note, size: s32(14)}}/>;
    y += float32(70);
    <Text session={session} props={{key: u64(22), bounds: {x: x, y: y, width: width, height: 44},
        text: "Drag over the stage to turn around it; scroll to zoom.", size: s32(14)}}/>;
    if (Model.PreviewAstralEven()) {
        y += float32(46);
        <Text session={session} props={{key: u64(24), bounds: {x: x, y: y, width: width, height: 44},
            text: "These practices have no astral session timings yet; steps are 20 s apart.", size: s32(14)}}/>;
    }
}

export function Frame(frame: App.Frame): void {
    const session: Session = {slot: frame.slot, epoch: frame.epoch};
    const viewport = frame.viewport;
    const area: Rectangle = {x: viewport.x, y: viewport.y,
        width: viewport.width - float32(360), height: viewport.height};
    const panel: Rectangle = {x: viewport.x + area.width, y: viewport.y,
        width: 360, height: viewport.height};
    const started = Model.PreviewBeginFrame(session, area);
    const view = Model.PreviewRead();

    <Box session={session} props={{key: u64(1), bounds: area,
        fill: {r: u8(243), g: u8(237), b: u8(225), a: u8(255)}}}/>;
    <Box session={session} props={{key: u64(2), bounds: panel,
        fill: {r: u8(232), g: u8(225), b: u8(211), a: u8(255)}}}/>;
    const texture = Model.PreviewStageTexture(session, area);
    if (texture.id !== u32(0)) {
        <Image session={session} props={{key: u64(3), bounds: area, texture: texture,
            smooth: !view.playing && !view.dragging, alt_text: "The practice stage"}}/>;
    }
    Controls(session, panel);
    Model.PreviewEndFrame(started);
}

export function main(argc: s32, argv: NativeRef<NativeRef<u8>>): s32 {
    const command = Model.PreviewStart(argc, argv);
    if (command !== s32(-1)) {
        Model.PreviewStop();
        return command;
    }
    const result = App.Run({title: "Figure preview", width: s32(1360), height: s32(900)}, Frame);
    VecFree(itemOptions);
    Model.PreviewStop();
    return result;
}
