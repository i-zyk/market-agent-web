import { Input } from "@market-agent-web/ui/components/input";
import { InputGroupInput } from "@market-agent-web/ui/components/input-group";
import { Textarea } from "@market-agent-web/ui/components/textarea";
import type { ChangeEvent, ComponentProps } from "react";

/**
 * 直接回传字符串值的输入框：表单里传 `field.handleChange` 即可，
 * 不用在 render-prop 里内联箭头函数（Biome `noJsxPropsBind`）。
 */
type TextInputProps = Omit<ComponentProps<typeof Input>, "onChange"> & {
	onValueChange: (value: string) => void;
};

export const TextInput = ({ onValueChange, ...props }: TextInputProps) => {
	const change = (event: ChangeEvent<HTMLInputElement>) =>
		onValueChange(event.currentTarget.value);
	return <Input {...props} onChange={change} />;
};

type TextAreaProps = Omit<ComponentProps<typeof Textarea>, "onChange"> & {
	onValueChange: (value: string) => void;
};

export const TextArea = ({ onValueChange, ...props }: TextAreaProps) => {
	const change = (event: ChangeEvent<HTMLTextAreaElement>) =>
		onValueChange(event.currentTarget.value);
	return <Textarea {...props} onChange={change} />;
};

type GroupTextInputProps = Omit<
	ComponentProps<typeof InputGroupInput>,
	"onChange"
> & {
	onValueChange: (value: string) => void;
};

/** 放在 `InputGroup` 里的输入框（如带「USDC」后缀的预算）。 */
export const GroupTextInput = ({
	onValueChange,
	...props
}: GroupTextInputProps) => {
	const change = (event: ChangeEvent<HTMLInputElement>) =>
		onValueChange(event.currentTarget.value);
	return <InputGroupInput {...props} onChange={change} />;
};
